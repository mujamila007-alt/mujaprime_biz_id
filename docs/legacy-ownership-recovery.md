# Ownership recovery protocol (disabled)
Scope: customers without D1 credentials, previously counted as 625. Recount before any rollout. No public route or automatic account creation.
1. Accept a recovery request with generic response regardless of account existence; apply abuse controls and do not disclose account details.
2. Staff reconcile exact Firestore registration ID and Turso ID, normalized email, conflicts and historical records. Email equality alone is not ownership evidence. Quarantine duplicates or inconsistent records.
3. Require verified control of a previously recorded trusted contact through an approved challenge provider and independent historical evidence reviewed by authorized staff. Never request passwords, full payment credentials or OTPs in chat. If no trusted contact exists, use manual escalation; do not auto-bind.
4. Record approval by two distinct authorized staff, evidence references only, expiry, immutable audit events and explicit customer consent. Do not store raw evidence in public logs.
5. Future implementation must use an atomic one-time grant bound to registration ID, verified identity, expiry and browser; reject replay, existing D1 account and conflicting identity. Credential creation requires separately reviewed implementation, unique constraints and rollback/reconciliation across stores.
6. Keep historical points and orders read-only; no transaction release, no bulk activation, no changes to customer records in this stage.
Acceptance: enumeration resistance, wrong contact, duplicate email, mismatched IDs, expired/replayed grants, concurrent claims, staff authorization and audit tests. No production activation until actual provider, runtime, backup and security review pass.
