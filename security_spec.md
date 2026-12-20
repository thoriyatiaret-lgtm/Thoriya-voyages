# THORIYA VOYAGES — Security Specification (Phase 0)

## 1. Data Invariants
1. **Default Deny**: Unmatched Firestore paths deny all reads and writes.
2. **Verified Admin Bootstrapping**: Only verified `thoriyatiaret@gmail.com` (`email_verified == true`) or an explicitly assigned admin doc holds `admin` privileges.
3. **Zero Privilege Escalation**: Newly authenticated users can only create `/users/{uid}` with `role == 'customer'` unless their verified email is in `settings/staff.employeeEmails` (`employee`) or equals `thoriyatiaret@gmail.com` (`admin`). Users cannot modify their own `role`.
4. **PII & Passport Isolation**: `/customers`, `/customers/{customerId}/documents`, `/bookings`, `/paymentSubmissions`, and `/ledgerTransactions` are NEVER publicly readable or listable by non-owner customers.
5. **Immutable Cash Register**: `/ledgerTransactions` and `/activityLogs` strictly deny all `update` and `delete` operations (`allow update, delete: if false`). Corrections occur exclusively through new `reversal` / `correction` documents.
6. **Atomic Payment Verification**: Approving a `/paymentSubmissions/{paymentId}` document requires `existsAfter(/databases/$(database)/documents/ledgerTransactions/$(incoming().ledgerTransactionId))` in the same Firestore batch so verified payments always enter the central cash register atomically.
7. **Unverified Payments Never Count**: Customers can only create `paymentSubmissions` with `status == 'pending'`; only staff can approve or reject.
8. **Strict Server Timestamps & Immortal Fields**: `createdAt == request.time`, `updatedAt == request.time`, and ownership/creator fields never mutate after creation.

## 2. The Dirty Dozen Adversarial Payloads
1. **Self-Admin Registration**: Customer writes `/users/cust1` with `{ role: "admin" }` → DENIED.
2. **Role Escalation Update**: Customer updates `/users/cust1` changing `role` to `"employee"` → DENIED.
3. **Email Spoof Attack**: Unverified JWT `{ email: "thoriyatiaret@gmail.com", email_verified: false }` reads `/ledgerTransactions` → DENIED.
4. **Blanket Customer Scrape**: Customer runs `list` on `/customers` without owner scoping → DENIED.
5. **Cross-Customer Passport Leak**: Customer A reads `/customers/custB/documents/pass1` → DENIED.
6. **Auto-Approved Payment**: Customer creates `/paymentSubmissions/p1` with `{ status: "approved" }` → DENIED.
7. **Shadow Ghost Field**: User injects `{ isVerified: true }` or `{ extraField: "x" }` on create → DENIED by `hasOnly()`.
8. **Orphaned Ledger Mutation**: Staff calls `update` or `delete` on `/ledgerTransactions/tx1` → DENIED.
9. **Unbacked Payment Approval**: Staff updates `/paymentSubmissions/p1` to `status: "approved"` without creating the linked `ledgerTransactionId` via `existsAfter()` → DENIED.
10. **ID Poisoning Attack**: Attacker creates `/offers/` with a 1500-char doc ID or special chars → DENIED by `isValidId()`.
11. **Timestamp Forgery**: Client creates a booking with backdated `createdAt` instead of `serverTimestamp()` → DENIED.
12. **Terminal State Flip**: Staff tries to reopen a `rejected` or `approved` payment submission → DENIED.
