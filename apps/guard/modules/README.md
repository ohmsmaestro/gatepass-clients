Local Expo modules (Kotlin), each built by its own ticket:

- `gate-keystore/`: Keystore AES key, wrap and unwrap, AES-GCM file crypto
- `gate-service/`: foreground service, exact alarms, boot receiver
- `kiosk/`: lock task, `FLAG_SECURE`, device-owner checks
- `sos-sms/`: `SmsManager` send with delivery intent
