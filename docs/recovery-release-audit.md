# Recovery release audit
Status: disabled, not release-ready. CI #191 passed; production b68b693 active.
- Password: strict legacy scrypt parameters, unavailable distinct from mismatch; actual Pages CPU/runtime unverified. Do not weaken hash.
- Lockout: version-guarded updates; targeted lockout and timing enumeration remain risks.
- Google: signed JWT, audience, nonce, existing HMAC binding; actual OAuth configuration and token unverified. JWKS rotation may temporarily reject new keys.
- Session/dashboard: signed 15-minute read-only session, version revocation, exact ID/email checks; shared signing secret and cross-store race remain risks.
- Ownership: submission and grant issuance deliberately reject all requests; contact proof, consent, reviewer provisioning, external audit and atomic credential creation absent. Reviewed expired requests need lifecycle resolution. No automatic linking.
- Rate: 5 global requests/minute per purpose, 5/IP/minute, fixed windows. At best 137 minutes for 685 one-request password attempts or 274 minutes for two-request Google flows, assuming no failures and perfectly distributed traffic. This is not measured throughput. Global exhaustion permits denial of service; separate reviewer budget helps but does not solve it. Do not raise production cap without runtime measurement and abuse protection. Consider per-account/IP controls plus bounded concurrency and bot protection; size from measured CPU and demand.
- D1: additive scripts not applied; require backup, schema review, migration test including all scripts and explicit authorization.
- Release gates: authenticated synthetic scrypt diagnostic, Firebase OAuth comparison, actual Google test, contact provider, security review, production migration approval, controlled customer test. Keep transaction hold.
