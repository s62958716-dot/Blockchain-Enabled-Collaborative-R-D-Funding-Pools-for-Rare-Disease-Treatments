/** @format */

import { describe, it, expect, beforeEach } from "vitest";
import { stringUtf8CV, uintCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_AMOUNT = 101;
const ERR_POOL_CLOSED = 102;
const ERR_INVALID_TOKEN = 103;
const ERR_TRANSFER_FAILED = 104;
const ERR_INSUFFICIENT_BALANCE = 105;
const ERR_POOL_NOT_FOUND = 106;
const ERR_ALREADY_CONTRIBUTED = 107;
const ERR_INVALID_MIN_CONTRIB = 108;
const ERR_INVALID_MAX_CONTRIB = 109;
const ERR_INVALID_TIMESTAMP = 110;
const ERR_REFUND_NOT_ALLOWED = 111;
const ERR_INVALID_STATUS = 112;
const ERR_MAX_CONTRIBUTORS_EXCEEDED = 113;
const ERR_INVALID_DISEASE_NAME = 114;
const ERR_INVALID_GOAL = 115;
const ERR_INVALID_DEADLINE = 116;
const ERR_DEADLINE_PASSED = 117;
const ERR_GOAL_REACHED = 118;
const ERR_INVALID_REFUND_THRESHOLD = 119;
const ERR_INVALID_OWNER = 120;

interface Pool {
  diseaseName: string;
  goal: number;
  deadline: number;
  currentBalance: number;
  status: boolean;
  timestamp: number;
  creator: string;
  tokenPrincipal: string | null;
  contributorsCount: number;
  refundThreshold: number;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class FundingPoolMock {
  state: {
    nextPoolId: number;
    maxPools: number;
    minContribAmount: number;
    maxContribAmount: number;
    maxContributors: number;
    owner: string;
    pools: Map<number, Pool>;
    contributors: Map<string, number>;
    poolsByName: Map<string, number>;
  } = {
    nextPoolId: 0,
    maxPools: 1000,
    minContribAmount: 100,
    maxContribAmount: 1000000,
    maxContributors: 500,
    owner: "ST1TEST",
    pools: new Map(),
    contributors: new Map(),
    poolsByName: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  stxTransfers: Array<{ amount: number; from: string; to: string }> = [];
  tokenTransfers: Array<{
    amount: number;
    from: string;
    to: string;
    token: string;
  }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextPoolId: 0,
      maxPools: 1000,
      minContribAmount: 100,
      maxContribAmount: 1000000,
      maxContributors: 500,
      owner: "ST1TEST",
      pools: new Map(),
      contributors: new Map(),
      poolsByName: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.stxTransfers = [];
    this.tokenTransfers = [];
  }

  setMinContrib(newMin: number): Result<boolean> {
    if (this.caller !== this.state.owner)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (newMin <= 0) return { ok: false, value: ERR_INVALID_MIN_CONTRIB };
    this.state.minContribAmount = newMin;
    return { ok: true, value: true };
  }

  setMaxContrib(newMax: number): Result<boolean> {
    if (this.caller !== this.state.owner)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (newMax <= this.state.minContribAmount)
      return { ok: false, value: ERR_INVALID_MAX_CONTRIB };
    this.state.maxContribAmount = newMax;
    return { ok: true, value: true };
  }

  setMaxContributors(newMax: number): Result<boolean> {
    if (this.caller !== this.state.owner)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (newMax <= 0) return { ok: false, value: ERR_INVALID_MAX_CONTRIB };
    this.state.maxContributors = newMax;
    return { ok: true, value: true };
  }

  createPool(
    diseaseName: string,
    goal: number,
    deadline: number,
    refundThreshold: number,
    tokenPrincipal: string | null
  ): Result<number> {
    if (!diseaseName || diseaseName.length > 100)
      return { ok: false, value: ERR_INVALID_DISEASE_NAME };
    if (goal <= 0) return { ok: false, value: ERR_INVALID_GOAL };
    if (deadline <= this.blockHeight)
      return { ok: false, value: ERR_INVALID_DEADLINE };
    if (refundThreshold > 100)
      return { ok: false, value: ERR_INVALID_REFUND_THRESHOLD };
    if (this.state.poolsByName.has(diseaseName))
      return { ok: false, value: ERR_ALREADY_CONTRIBUTED };
    if (this.state.nextPoolId >= this.state.maxPools)
      return { ok: false, value: ERR_MAX_CONTRIBUTORS_EXCEEDED };

    const id = this.state.nextPoolId;
    const pool: Pool = {
      diseaseName,
      goal,
      deadline,
      currentBalance: 0,
      status: true,
      timestamp: this.blockHeight,
      creator: this.caller,
      tokenPrincipal,
      contributorsCount: 0,
      refundThreshold,
    };
    this.state.pools.set(id, pool);
    this.state.poolsByName.set(diseaseName, id);
    this.state.nextPoolId++;
    return { ok: true, value: id };
  }

  contribute(poolId: number, amount: number): Result<boolean> {
    const pool = this.state.pools.get(poolId);
    if (!pool) return { ok: false, value: ERR_POOL_NOT_FOUND };
    if (
      amount < this.state.minContribAmount ||
      amount > this.state.maxContribAmount
    )
      return { ok: false, value: ERR_INVALID_AMOUNT };
    if (!pool.status) return { ok: false, value: ERR_POOL_CLOSED };
    if (this.blockHeight >= pool.deadline)
      return { ok: false, value: ERR_DEADLINE_PASSED };
    if (pool.currentBalance >= pool.goal)
      return { ok: false, value: ERR_GOAL_REACHED };
    if (pool.contributorsCount >= this.state.maxContributors)
      return { ok: false, value: ERR_MAX_CONTRIBUTORS_EXCEEDED };

    const key = `${poolId}-${this.caller}`;
    const currentContrib = this.state.contributors.get(key) || 0;
    this.state.contributors.set(key, currentContrib + amount);

    if (pool.tokenPrincipal) {
      this.tokenTransfers.push({
        amount,
        from: this.caller,
        to: "contract",
        token: pool.tokenPrincipal,
      });
    } else {
      this.stxTransfers.push({ amount, from: this.caller, to: "contract" });
    }

    pool.currentBalance += amount;
    if (currentContrib === 0) pool.contributorsCount++;
    return { ok: true, value: true };
  }

  refund(poolId: number): Result<boolean> {
    const pool = this.state.pools.get(poolId);
    if (!pool) return { ok: false, value: ERR_POOL_NOT_FOUND };
    const key = `${poolId}-${this.caller}`;
    const contrib = this.state.contributors.get(key);
    if (!contrib) return { ok: false, value: ERR_INSUFFICIENT_BALANCE };
    if (pool.status) return { ok: false, value: ERR_REFUND_NOT_ALLOWED };
    if (pool.currentBalance >= (pool.goal * pool.refundThreshold) / 100)
      return { ok: false, value: ERR_REFUND_NOT_ALLOWED };

    if (pool.tokenPrincipal) {
      this.tokenTransfers.push({
        amount: contrib,
        from: "contract",
        to: this.caller,
        token: pool.tokenPrincipal,
      });
    } else {
      this.stxTransfers.push({
        amount: contrib,
        from: "contract",
        to: this.caller,
      });
    }

    this.state.contributors.delete(key);
    pool.currentBalance -= contrib;
    pool.contributorsCount--;
    return { ok: true, value: true };
  }

  closePool(poolId: number): Result<boolean> {
    const pool = this.state.pools.get(poolId);
    if (!pool) return { ok: false, value: ERR_POOL_NOT_FOUND };
    if (this.caller !== this.state.owner)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (!pool.status) return { ok: false, value: ERR_INVALID_STATUS };
    pool.status = false;
    return { ok: true, value: true };
  }

  getPoolCount(): Result<number> {
    return { ok: true, value: this.state.nextPoolId };
  }

  getPoolBalance(id: number): Result<number> {
    const pool = this.state.pools.get(id);
    if (!pool) return { ok: false, value: ERR_POOL_NOT_FOUND };
    return { ok: true, value: pool.currentBalance };
  }
}

describe("FundingPool", () => {
  let contract: FundingPoolMock;

  beforeEach(() => {
    contract = new FundingPoolMock();
    contract.reset();
  });

  it("creates a pool successfully", () => {
    const result = contract.createPool("DiseaseA", 10000, 100, 50, null);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const pool = contract.state.pools.get(0);
    expect(pool?.diseaseName).toBe("DiseaseA");
    expect(pool?.goal).toBe(10000);
    expect(pool?.deadline).toBe(100);
    expect(pool?.refundThreshold).toBe(50);
    expect(pool?.tokenPrincipal).toBe(null);
  });

  it("rejects duplicate pool names", () => {
    contract.createPool("DiseaseA", 10000, 100, 50, null);
    const result = contract.createPool("DiseaseA", 20000, 200, 60, null);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ALREADY_CONTRIBUTED);
  });

  it("contributes successfully with STX", () => {
    contract.createPool("DiseaseB", 5000, 50, 20, null);
    const result = contract.contribute(0, 200);
    expect(result.ok).toBe(true);
    expect(contract.stxTransfers).toEqual([
      { amount: 200, from: "ST1TEST", to: "contract" },
    ]);
    const balance = contract.getPoolBalance(0);
    expect(balance.value).toBe(200);
  });

  it("contributes successfully with token", () => {
    contract.createPool("DiseaseC", 10000, 100, 50, "TOKEN1");
    const result = contract.contribute(0, 300);
    expect(result.ok).toBe(true);
    expect(contract.tokenTransfers).toEqual([
      { amount: 300, from: "ST1TEST", to: "contract", token: "TOKEN1" },
    ]);
  });

  it("rejects contribution below min", () => {
    contract.createPool("DiseaseD", 10000, 100, 50, null);
    const result = contract.contribute(0, 50);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_AMOUNT);
  });

  it("rejects contribution after deadline", () => {
    contract.createPool("DiseaseE", 10000, 10, 50, null);
    contract.blockHeight = 20;
    const result = contract.contribute(0, 200);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_DEADLINE_PASSED);
  });

  it("issues refund successfully", () => {
    contract.createPool("DiseaseF", 10000, 100, 50, null);
    contract.contribute(0, 200);
    contract.closePool(0);
    contract.state.pools.get(0)!.currentBalance = 4000;
    const result = contract.refund(0);
    expect(result.ok).toBe(true);
    expect(contract.stxTransfers[1]).toEqual({
      amount: 200,
      from: "contract",
      to: "ST1TEST",
    });
    const balance = contract.getPoolBalance(0);
    expect(balance.value).toBe(3800);
  });

  it("rejects refund when pool active", () => {
    contract.createPool("DiseaseG", 10000, 100, 50, null);
    contract.contribute(0, 200);
    const result = contract.refund(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_REFUND_NOT_ALLOWED);
  });

  it("closes pool successfully", () => {
    contract.createPool("DiseaseH", 10000, 100, 50, null);
    const result = contract.closePool(0);
    expect(result.ok).toBe(true);
    const pool = contract.state.pools.get(0);
    expect(pool?.status).toBe(false);
  });

  it("rejects close by non-owner", () => {
    contract.createPool("DiseaseI", 10000, 100, 50, null);
    contract.caller = "ST2FAKE";
    const result = contract.closePool(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("sets min contrib successfully", () => {
    const result = contract.setMinContrib(200);
    expect(result.ok).toBe(true);
    expect(contract.state.minContribAmount).toBe(200);
  });

  it("rejects invalid min contrib", () => {
    const result = contract.setMinContrib(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_MIN_CONTRIB);
  });

  it("gets pool count correctly", () => {
    contract.createPool("DiseaseJ", 10000, 100, 50, null);
    contract.createPool("DiseaseK", 20000, 200, 60, null);
    const result = contract.getPoolCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("parses pool name with Clarity", () => {
    const cv = stringUtf8CV("DiseaseL");
    expect(cv.value).toBe("DiseaseL");
  });

  it("parses amount with Clarity", () => {
    const cv = uintCV(500);
    expect(cv.value).toEqual(BigInt(500));
  });
});
