#!/bin/sh
# Restore chrome-sandbox setuid bit (electron-builder strips it when run as non-root)
SANDBOX="/opt/md-reader/chrome-sandbox"
if [ -f "$SANDBOX" ]; then
  chown root:root "$SANDBOX" || true
  chmod 4755 "$SANDBOX" || true
fi

# Refresh MIME / desktop databases so .md association takes effect immediately
if command -v update-mime-database >/dev/null 2>&1; then
  update-mime-database /usr/share/mime || true
fi
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database /usr/share/applications || true
fi
exit 0
