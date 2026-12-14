# OMEGA VPS deployment

This project needs a continuously running Docker VPS. GitHub alone cannot host the Node process, WebRTC media relay, UDP traffic or FFmpeg encoder.

## Requirements
- Linux VPS with Docker Engine and Docker Compose plugin.
- Two DNS names (for example studio.example.com and media.example.com), both A records pointing to the VPS IPv4.
- Firewall: TCP 80, 443 and 8189; UDP 443 and 8189.
- TikTok account with LIVE access. TikTok RTMP server/key are available only when TikTok offers them to that account.

## Deploy
1. Clone the repository on the VPS and enter its directory:
   `git clone https://github.com/ahmettezer31-byte/cautious-tribble.git && cd cautious-tribble`
2. Copy `.env.production.example` to `.env`.
3. Edit `.env`: set OMEGA_HOST, MEDIAMTX_HOST and ACME_EMAIL to your real DNS names/email.
4. Generate a private admin token on the VPS with `openssl rand -hex 32`. Put it in OMEGA_ADMIN_TOKEN in `.env`. Never paste it into chat or commit it.
5. Optionally set AI_API_URL, AI_API_KEY and AI_MODEL on the VPS. AI_API_URL must be an OpenAI Chat Completions-compatible endpoint (for example `https://api.openai.com/v1/chat/completions`), and the model must accept the `messages` request format. Without all three values the app cannot generate new AI dialogue. The built-in espeak-ng voice only reads supplied text; it does not create dialogue.
6. For cloud speech, optionally set TTS_API_URL and TTS_API_KEY to an OpenAI-compatible `/audio/speech` endpoint. Otherwise the Docker image uses local espeak-ng.
6. Start the stack: `docker compose up -d --build`.
7. Check services: `docker compose ps`; logs: `docker compose logs -f omega mediamtx caddy`.
8. Open `https://OMEGA_HOST` on the Android phone.
9. Start TikTok LIVE yourself in the TikTok app. In OMEGA, connect to the public LIVE username and verify that actual comments/events arrive.
10. Tap “Görüntü + Mikrofonu Bağla” and grant microphone permission. Keep the browser page active while using this mobile WebRTC source.
11. If TikTok provides RTMP credentials to your account, enter the RTMP server, stream key and OMEGA_ADMIN_TOKEN in the panel, then start forwarding.
12. The Android WebRTC publisher uses a public STUN service for NAT discovery. Keep UDP/TCP 8189 reachable on the VPS. Some restrictive mobile networks may still require a TURN relay; this repository does not currently provision one, so test from the actual mobile connection.

## Limitations that must remain clear
- The service does not create or start a TikTok LIVE. The account owner starts it in TikTok.
- TikTok comment/gift ingestion currently uses an unofficial LIVE Webcast connector and can stop working if TikTok changes its service.
- RTMP credentials are account/region/eligibility dependent and are not guaranteed.
- AI dialogue requires a compatible AI API endpoint and secret configured privately on the VPS.
- The live 3D stage now includes a fully 3D farm-studio environment (barn walls, timber frame, windows, floor, sign, desk, chairs, microphones, lamps, shelves, hay bales and plants) plus two animated procedural 3D human-like stand-in hosts. These are not photoreal, identity-matched human scans. For cinematic likeness to the user's reference photos, two separately generated/licensed rigged GLB character assets with facial blendshapes and body animations are still required; 3D asset generation is not included in the currently available free generation allowance.
- The phone browser must stay active and connected for its WebRTC camera/microphone source. This is not a device-free, unattended broadcast. The current target is a five-hour session, not 24/7 operation; the phone, browser tab and WebRTC media source must remain active throughout.
- The five-hour display now uses the server's FFmpeg start timestamp, so refreshing the browser does not reset elapsed time. It is a duration monitor, not a guarantee or auto-recovery mechanism. Validate WebRTC source, server audio and TikTok RTMP forwarding separately before relying on a public broadcast.

## Security
- Never commit `.env`; keep it only on the VPS.
- Do not share TikTok stream keys or OMEGA_ADMIN_TOKEN.
- Keep RTSP port 8554 private inside the Docker network.
- Keep only the documented public ports open in the VPS firewall.
