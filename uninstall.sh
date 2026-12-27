#!/usr/bin/env bash
set -Eeuo pipefail

if [[ -z "${PANEL_DIR:-}" ]]; then
    for d in "$PWD" /var/www/pterodactyl /app; do
        [[ -f "$d/artisan" ]] && { PANEL_DIR="$d"; break; }
    done
fi
[[ -f "${PANEL_DIR:-}/artisan" ]] || { echo "[ERROR] Panel tidak ditemukan. Jalankan dengan PANEL_DIR=/path/panel" >&2; exit 1; }

uninstall_theme() {
    local f found=0
    local start='XS-PEDIA COMIC THEME START' end='XS-PEDIA COMIC THEME END'
    while IFS= read -r f; do
        grep -q "$end" "$f" || { echo "[WARN ] Marker tidak lengkap, dilewati: $f" >&2; continue; }
        sed -i "/$start/,/$end/d" "$f"
        echo "[  OK  ] Tema dicabut dari $f"
        found=1
    done < <(grep -rl "$start" "$PANEL_DIR/resources/views" 2>/dev/null || true)

    if [[ -d "$PANEL_DIR/themes/xs-pedia-comic" ]]; then
        (cd "$PANEL_DIR" && php artisan p:theme:reset >/dev/null 2>&1) || true
        rm -rf "$PANEL_DIR/themes/xs-pedia-comic"
        found=1
    fi
    [[ -d "$PANEL_DIR/public/themes/xs-pedia-comic" ]] && found=1
    rm -rf "$PANEL_DIR/public/themes/xs-pedia-comic"
    rm -f "$PANEL_DIR/.xs-pedia-comic-backup/method"
    (cd "$PANEL_DIR" && php artisan view:clear >/dev/null 2>&1) || echo "[WARN ] Jalankan manual: php artisan view:clear" >&2

    if grep -rq "$start" "$PANEL_DIR/resources/views" 2>/dev/null; then
        echo "[ERROR] Tema masih tersisa. Cek izin tulis folder panel." >&2
        return 1
    fi
    if (( found )); then echo "[  OK  ] Tema sudah dihapus. Bersihkan cache browser."
    else echo "[WARN ] Tema tidak ditemukan di $PANEL_DIR." >&2; fi
}

uninstall_theme
