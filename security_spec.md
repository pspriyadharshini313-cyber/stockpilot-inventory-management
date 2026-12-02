# StockPilot Security Specification

## 1. Data Invariants

1. **Workspace Isolation**: Every `Product`, `StockMovement`, and `UserWorkspace` document is strictly owned by a verified Firebase Auth user (`ownerId == request.auth.uid` and `email_verified == true`).
2. **Non-Negative Stock Guarantee**: A `Product` record's `quantity` must always be a non-negative integer (`0 <= quantity <= 1,000,000`). Negative stock adjustments are blocked both in client validation and Firestore Security Rules.
3. **Movement-to-Product Atomicity**: Every `StockMovement` record must reference an existing or atomically written `Product` owned by the same user, and the product's post-write `quantity` and `updatedAt` must match `newQuantity` and `request.time`.
4. **Arithmetic Consistency**: A `StockMovement` of type `'in'` must satisfy `newQuantity == previousQuantity + quantityChange`, and type `'out'` must satisfy `newQuantity == previousQuantity - quantityChange` with `quantityChange >= 1` and `newQuantity >= 0`.
5. **Immutable Audit Trail**: `StockMovement` records cannot be updated after creation (`allow update: if false`).
6. **Temporal & Ownership Immutability**: `ownerId` and `createdAt` on `Product` and `uid` and `createdAt` on `UserWorkspace` cannot be modified after creation, and `createdAt` / `updatedAt` must equal `request.time`.
7. **Strict Schema Enforcement**: Shadow/ghost fields are rejected on every create and update via `hasAll` / `hasOnly` and `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Collection | Malicious Payload / Condition | Expected Result |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Unauthenticated Product Create | `/products/{id}` | `request.auth == null` | `PERMISSION_DENIED` |
| 2 | Unverified Email Write | `/products/{id}` | `request.auth.token.email_verified == false` | `PERMISSION_DENIED` |
| 3 | Cross-Tenant Owner Spoofing | `/products/{id}` | `{ ownerId: "victim_uid", ... }` by attacker | `PERMISSION_DENIED` |
| 4 | Negative Stock Quantity | `/products/{id}` | `{ quantity: -5, ... }` | `PERMISSION_DENIED` |
| 5 | Ghost / Shadow Field Injection | `/products/{id}` | `{ ..., isAdmin: true }` | `PERMISSION_DENIED` |
| 6 | Invalid SKU Format / Poison ID | `/products/../../bad` | Invalid document ID or lowercase/space SKU `"bad sku"` | `PERMISSION_DENIED` |
| 7 | Client-Forged Timestamp | `/products/{id}` | `{ createdAt: Timestamp(2020-01-01) }` | `PERMISSION_DENIED` |
| 8 | Cross-Tenant Blanket List Query | `/products` | `list` query without `where('ownerId', '==', uid)` | `PERMISSION_DENIED` |
| 9 | Immutable `ownerId` Tampering | `/products/{id}` | `update({ ownerId: "other_uid" })` | `PERMISSION_DENIED` |
| 10 | Orphaned Stock Movement | `/stockMovements/{id}` | `{ productId: "nonexistent_prod", ... }` without atomic product write | `PERMISSION_DENIED` |
| 11 | Forged Stock Math | `/stockMovements/{id}` | `{ type: "out", previousQuantity: 5, quantityChange: 10, newQuantity: -5 }` | `PERMISSION_DENIED` |
| 12 | Stock Movement Log Tampering | `/stockMovements/{id}` | `update({ quantityChange: 999 })` | `PERMISSION_DENIED` |
