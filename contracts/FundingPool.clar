(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-AMOUNT u101)
(define-constant ERR-POOL-CLOSED u102)
(define-constant ERR-INVALID-TOKEN u103)
(define-constant ERR-TRANSFER-FAILED u104)
(define-constant ERR-INSUFFICIENT-BALANCE u105)
(define-constant ERR-POOL-NOT-FOUND u106)
(define-constant ERR-ALREADY-CONTRIBUTED u107)
(define-constant ERR-INVALID-MIN-CONTRIB u108)
(define-constant ERR-INVALID-MAX-CONTRIB u109)
(define-constant ERR-INVALID-TIMESTAMP u110)
(define-constant ERR-REFUND-NOT-ALLOWED u111)
(define-constant ERR-INVALID-STATUS u112)
(define-constant ERR-MAX-CONTRIBUTORS-EXCEEDED u113)
(define-constant ERR-INVALID-DISEASE-NAME u114)
(define-constant ERR-INVALID-GOAL u115)
(define-constant ERR-INVALID-DEADLINE u116)
(define-constant ERR-DEADLINE-PASSED u117)
(define-constant ERR-GOAL-REACHED u118)
(define-constant ERR-INVALID-REFUND-THRESHOLD u119)
(define-constant ERR-INVALID-OWNER u120)

(define-data-var next-pool-id uint u0)
(define-data-var max-pools uint u1000)
(define-data-var min-contrib-amount uint u100)
(define-data-var max-contrib-amount uint u1000000)
(define-data-var max-contributors uint u500)
(define-data-var owner principal tx-sender)

(define-map pools
  uint
  {
    disease-name: (string-utf8 100),
    goal: uint,
    deadline: uint,
    current-balance: uint,
    status: bool,
    timestamp: uint,
    creator: principal,
    token-principal: (optional principal),
    contributors-count: uint,
    refund-threshold: uint
  }
)

(define-map contributors
  { pool-id: uint, contributor: principal }
  uint
)

(define-map pools-by-name
  (string-utf8 100)
  uint
)

(define-trait fungible-token
  (
    (transfer (uint principal principal (optional (buff 34))) (response bool uint))
    (get-balance (principal) (response uint uint))
  )
)

(define-read-only (get-pool (id uint))
  (map-get? pools id)
)

(define-read-only (get-contribution (pool-id uint) (contributor principal))
  (map-get? contributors { pool-id: pool-id, contributor: contributor })
)

(define-read-only (get-pool-balance (id uint))
  (match (map-get? pools id)
    pool (ok (get current-balance pool))
    (err ERR-POOL-NOT-FOUND)
  )
)

(define-read-only (is-pool-active (id uint))
  (match (map-get? pools id)
    pool (ok (get status pool))
    (err ERR-POOL-NOT-FOUND)
  )
)

(define-private (validate-amount (amount uint))
  (if (and (>= amount (var-get min-contrib-amount)) (<= amount (var-get max-contrib-amount)))
      (ok true)
      (err ERR-INVALID-AMOUNT))
)

(define-private (validate-disease-name (name (string-utf8 100)))
  (if (and (> (len name) u0) (<= (len name) u100))
      (ok true)
      (err ERR-INVALID-DISEASE-NAME))
)

(define-private (validate-goal (goal uint))
  (if (> goal u0)
      (ok true)
      (err ERR-INVALID-GOAL))
)

(define-private (validate-deadline (deadline uint))
  (if (> deadline block-height)
      (ok true)
      (err ERR-INVALID-DEADLINE))
)

(define-private (validate-refund-threshold (threshold uint))
  (if (<= threshold u100)
      (ok true)
      (err ERR-INVALID-REFUND-THRESHOLD))
)

(define-private (validate-owner (p principal))
  (if (is-eq p (var-get owner))
      (ok true)
      (err ERR-NOT-AUTHORIZED))
)

(define-private (validate-token (token <fungible-token>))
  (ok true)
)

(define-public (set-min-contrib (new-min uint))
  (begin
    (try! (validate-owner tx-sender))
    (try! (if (> new-min u0) (ok true) (err ERR-INVALID-MIN-CONTRIB)))
    (var-set min-contrib-amount new-min)
    (ok true)
  )
)

(define-public (set-max-contrib (new-max uint))
  (begin
    (try! (validate-owner tx-sender))
    (try! (if (> new-max (var-get min-contrib-amount)) (ok true) (err ERR-INVALID-MAX-CONTRIB)))
    (var-set max-contrib-amount new-max)
    (ok true)
  )
)

(define-public (set-max-contributors (new-max uint))
  (begin
    (try! (validate-owner tx-sender))
    (if (> new-max u0)
        (begin
          (var-set max-contributors new-max)
          (ok true)
        )
        (err ERR-INVALID-MAX-CONTRIB)
    )
  )
)

(define-public (create-pool
  (disease-name (string-utf8 100))
  (goal uint)
  (deadline uint)
  (refund-threshold uint)
  (token-principal (optional principal))
)
  (let (
    (next-id (var-get next-pool-id))
  )
    (try! (validate-disease-name disease-name))
    (try! (validate-goal goal))
    (try! (validate-deadline deadline))
    (try! (validate-refund-threshold refund-threshold))
    (asserts! (is-none (map-get? pools-by-name disease-name)) (err ERR-ALREADY-CONTRIBUTED))
    (asserts! (< next-id (var-get max-pools)) (err ERR-MAX-CONTRIBUTORS-EXCEEDED))
    (map-set pools next-id
      {
        disease-name: disease-name,
        goal: goal,
        deadline: deadline,
        current-balance: u0,
        status: true,
        timestamp: block-height,
        creator: tx-sender,
        token-principal: token-principal,
        contributors-count: u0,
        refund-threshold: refund-threshold
      }
    )
    (map-set pools-by-name disease-name next-id)
    (var-set next-pool-id (+ next-id u1))
    (print { event: "pool-created", id: next-id })
    (ok next-id)
  )
)

(define-public (contribute (pool-id uint) (amount uint))
  (let (
    (pool (unwrap! (map-get? pools pool-id) (err ERR-POOL-NOT-FOUND)))
    (current-contrib (default-to u0 (map-get? contributors { pool-id: pool-id, contributor: tx-sender })))
  )
    (try! (validate-amount amount))
    (asserts! (get status pool) (err ERR-POOL-CLOSED))
    (asserts! (< block-height (get deadline pool)) (err ERR-DEADLINE-PASSED))
    (asserts! (< (get current-balance pool) (get goal pool)) (err ERR-GOAL-REACHED))
    (asserts! (< (get contributors-count pool) (var-get max-contributors)) (err ERR-MAX-CONTRIBUTORS-EXCEEDED))
    (if (is-eq current-contrib u0)
        (map-set contributors { pool-id: pool-id, contributor: tx-sender } amount)
        (map-set contributors { pool-id: pool-id, contributor: tx-sender } (+ current-contrib amount))
    )
    (match (get token-principal pool)
      token-p
        (let ((token-contract (contract-call? token-p <fungible-token>)))
          (try! (contract-call? token-contract transfer amount tx-sender (as-contract tx-sender) none))
        )
      (try! (stx-transfer? amount tx-sender (as-contract tx-sender)))
    )
    (map-set pools pool-id
      (merge pool {
        current-balance: (+ (get current-balance pool) amount),
        contributors-count: (if (is-eq current-contrib u0) (+ (get contributors-count pool) u1) (get contributors-count pool))
      })
    )
    (print { event: "contribution-made", pool-id: pool-id, amount: amount })
    (ok true)
  )
)

(define-public (refund (pool-id uint))
  (let (
    (pool (unwrap! (map-get? pools pool-id) (err ERR-POOL-NOT-FOUND)))
    (contrib (unwrap! (map-get? contributors { pool-id: pool-id, contributor: tx-sender }) (err ERR-INSUFFICIENT-BALANCE)))
  )
    (asserts! (not (get status pool)) (err ERR-REFUND-NOT-ALLOWED))
    (asserts! (< (get current-balance pool) (* (get goal pool) (get refund-threshold pool) / u100)) (err ERR-REFUND-NOT-ALLOWED))
    (match (get token-principal pool)
      token-p
        (let ((token-contract (contract-call? token-p <fungible-token>)))
          (as-contract (try! (contract-call? token-contract transfer contrib tx-sender tx-sender none)))
        )
      (as-contract (try! (stx-transfer? contrib tx-sender tx-sender)))
    )
    (map-delete contributors { pool-id: pool-id, contributor: tx-sender })
    (map-set pools pool-id
      (merge pool {
        current-balance: (- (get current-balance pool) contrib),
        contributors-count: (- (get contributors-count pool) u1)
      })
    )
    (print { event: "refund-issued", pool-id: pool-id, amount: contrib })
    (ok true)
  )
)

(define-public (close-pool (pool-id uint))
  (let (
    (pool (unwrap! (map-get? pools pool-id) (err ERR-POOL-NOT-FOUND)))
  )
    (try! (validate-owner tx-sender))
    (asserts! (get status pool) (err ERR-INVALID-STATUS))
    (map-set pools pool-id (merge pool { status: false }))
    (print { event: "pool-closed", id: pool-id })
    (ok true)
  )
)

(define-public (get-pool-count)
  (ok (var-get next-pool-id))
)