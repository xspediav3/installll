#!/usr/bin/env bash
set -Eeuo pipefail

THEME_NAME="XS-Pedia Comic"
THEME_ID="xs-pedia-comic"
THEME_VERSION="2.4.0"
RAW_BASE="${RAW_BASE:-https://raw.githubusercontent.com/xspediav3/installll/refs/heads/main}"

say()  { printf '\033[1;36m[XS-PEDIA]\033[0m %s\n' "$*"; }
ok()   { printf '\033[1;32m[  OK  ]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[WARN ]\033[0m %s\n' "$*" >&2; }
die()  { printf '\033[1;31m[ERROR]\033[0m %s\n' "$*" >&2; exit 1; }

# ---------- Tampilan loading & menu ----------
loading() {
    local label="$1" i bar spin='|/-\'
    [[ -t 1 ]] || { say "$label..."; return 0; }
    for ((i=0; i<=25; i++)); do
        printf -v bar '%*s' "$i" ''
        printf '\r\033[1;33m %s \033[1;36m%-22s \033[1;34m[%-25s]\033[1;37m %3d%%\033[0m' \
            "${spin:i%4:1}" "$label" "${bar// /#}" $((i*4))
        sleep 0.05
    done
    printf '\n'
}

banner() {
    [[ -t 1 ]] && clear 2>/dev/null || true
    printf '\033[1;33m'
    cat <<'ART'
  +------------------------------------+
  |   XS-PEDIA  COMIC  THEME           |
  |   Installer Pterodactyl            |
  +------------------------------------+
ART
    printf '\033[0m'
}

# Pilihan bisa lewat argumen (bash install.sh 1) atau variabel ACTION.
ACTION="${1:-${ACTION:-}}"
banner
loading "Memuat installer"
if [[ -z "$ACTION" ]]; then
    if { exec 3</dev/tty; } 2>/dev/null; then
        printf '\n  \033[1;32m[1]\033[0m Install tema\n  \033[1;31m[2]\033[0m Uninstall tema\n\n'
        while true; do
            read -r -u 3 -p "  Pilih 1 atau 2: " ACTION || die "Tidak ada pilihan."
            [[ "$ACTION" == "1" || "$ACTION" == "2" ]] && break
            warn "Ketik 1 atau 2."
        done
        exec 3<&-
    else
        ACTION=1
        say "Terminal tidak interaktif, otomatis memilih Install."
    fi
fi
[[ "$ACTION" == "1" || "$ACTION" == "2" ]] || die "Pilihan tidak dikenal: $ACTION (pakai 1 atau 2)."

command -v curl >/dev/null 2>&1 || die "curl belum terpasang."
command -v php >/dev/null 2>&1 || die "PHP CLI tidak ditemukan."
command -v python3 >/dev/null 2>&1 || die "python3 tidak ditemukan; dibutuhkan untuk menyisipkan asset secara aman."

if [[ -n "${PANEL_DIR:-}" ]]; then
    :
elif [[ -f "$PWD/artisan" ]]; then
    PANEL_DIR="$PWD"
elif [[ -f /var/www/pterodactyl/artisan ]]; then
    PANEL_DIR="/var/www/pterodactyl"
else
    PANEL_DIR="/app"
fi
PANEL_DIR="$(cd "$PANEL_DIR" 2>/dev/null && pwd)" || die "Direktori panel tidak ditemukan. Jalankan dengan PANEL_DIR=/path/pterodactyl."
[[ -f "$PANEL_DIR/artisan" ]] || die "File artisan tidak ditemukan di $PANEL_DIR. Pastikan PANEL_DIR mengarah ke root Pterodactyl."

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

if [[ "$ACTION" == "2" ]]; then
    loading "Menghapus tema"
    uninstall_theme
    exit 0
fi

BACKUP_DIR="$PANEL_DIR/.xs-pedia-comic-backup"
mkdir -p "$BACKUP_DIR"

fetch_file() {
    local remote_path="$1" destination="$2"
    mkdir -p "$(dirname "$destination")"
    curl --fail --silent --show-error --location --retry 3 --retry-delay 2 \
        "$RAW_BASE/$remote_path" -o "$destination" \
        || die "Gagal mengunduh $remote_path dari GitHub Raw. Pastikan file ada di repository."
    [[ -s "$destination" ]] || die "File unduhan kosong: $remote_path"
}

clear_views() {
    if (cd "$PANEL_DIR" && php artisan view:clear >/dev/null 2>&1); then
        ok "Cache Blade dibersihkan."
    else
        warn "Cache Blade tidak dapat dibersihkan otomatis. Jalankan: cd $PANEL_DIR && php artisan view:clear"
    fi
}

install_v1() {
    local wrapper="$PANEL_DIR/resources/views/templates/wrapper.blade.php"
    local admin="$PANEL_DIR/resources/views/layouts/admin.blade.php"
    local theme_dir="$PANEL_DIR/public/themes/$THEME_ID"
    local backup_v1="$BACKUP_DIR/v1"

    [[ -f "$wrapper" ]] || die "Layout client tidak ditemukan: resources/views/templates/wrapper.blade.php."
    [[ -f "$admin" ]] || admin="$wrapper"

    mkdir -p "$backup_v1/templates" "$backup_v1/layouts" "$backup_v1/public/themes/$THEME_ID"
    [[ -f "$backup_v1/templates/wrapper.blade.php" ]] || cp -a "$wrapper" "$backup_v1/templates/wrapper.blade.php"
    [[ "$admin" == "$wrapper" ]] || [[ -f "$backup_v1/layouts/admin.blade.php" ]] || cp -a "$admin" "$backup_v1/layouts/admin.blade.php"

    if [[ ! -f "$backup_v1/css-state-saved" ]]; then
        if [[ -f "$theme_dir/theme.css" ]]; then
            cp -a "$theme_dir/theme.css" "$backup_v1/public/themes/$THEME_ID/theme.css"
            touch "$backup_v1/css-existed"
        fi
        touch "$backup_v1/css-state-saved"
    fi
    if [[ ! -f "$backup_v1/js-state-saved" ]]; then
        if [[ -f "$theme_dir/theme.js" ]]; then
            cp -a "$theme_dir/theme.js" "$backup_v1/public/themes/$THEME_ID/theme.js"
            touch "$backup_v1/js-existed"
        fi
        touch "$backup_v1/js-state-saved"
    fi

    say "Mengunduh stylesheet dan runtime tema..."
    mkdir -p "$theme_dir"
    fetch_file "theme.css" "$theme_dir/theme.css.tmp"
    fetch_file "theme.js" "$theme_dir/theme.js.tmp"
    mv -f "$theme_dir/theme.css.tmp" "$theme_dir/theme.css"
    mv -f "$theme_dir/theme.js.tmp" "$theme_dir/theme.js"
    chmod 755 "$PANEL_DIR/public/themes" "$theme_dir"
    chmod 644 "$theme_dir/theme.css" "$theme_dir/theme.js"

    say "Memasang CSS dan JavaScript ke layout client dan admin..."
    python3 - "$wrapper" "$admin" "$THEME_VERSION" <<'PY'
import pathlib, re, sys
version = sys.argv[3]
snippet = (
    '    <!-- XS-PEDIA COMIC THEME START -->\n'
    f'    <link rel="stylesheet" href="{{{{ asset(\'themes/xs-pedia-comic/theme.css\') }}}}?v={version}">\n'
    f'    <script src="{{{{ asset(\'themes/xs-pedia-comic/theme.js\') }}}}?v={version}" defer></script>\n'
    '    <!-- XS-PEDIA COMIC THEME END -->'
)
for raw_path in sys.argv[1:3]:
    path = pathlib.Path(raw_path)
    content = path.read_text(encoding='utf-8')
    start = content.find('<!-- XS-PEDIA COMIC THEME START -->')
    end_marker = '<!-- XS-PEDIA COMIC THEME END -->'
    if start >= 0:
        end = content.find(end_marker, start)
        if end < 0:
            raise SystemExit(f'[error] Marker tema tidak lengkap pada {path}; file tidak diubah.')
        end += len(end_marker)
        prefix = content[:start]
        suffix = content[end:]
        content = prefix + snippet + suffix
        path.write_text(content, encoding='utf-8')
        print(f'[updated] {path}')
        continue
    match = re.search(r'</head\s*>', content, flags=re.IGNORECASE)
    if not match:
        raise SystemExit(f'[error] Tag </head> tidak ditemukan pada {path}; file tidak diubah.')
    prefix = content[:match.start()]
    suffix = content[match.start():]
    if prefix and not prefix.endswith(('\n', '\r')):
        prefix += '\n'
    content = prefix + snippet + '\n    ' + suffix
    path.write_text(content, encoding='utf-8')
    print(f'[patched] {path}')
PY

    grep -q 'XS-PEDIA COMIC THEME START' "$wrapper" || die "Link tema gagal dipasang ke layout client."
    grep -q 'XS-PEDIA COMIC THEME START' "$admin" || die "Link tema gagal dipasang ke layout admin."
    printf 'v1\n' > "$BACKUP_DIR/method"
    clear_views
    ok "Tema $THEME_NAME $THEME_VERSION berhasil dipasang untuk Pterodactyl 1.x."
    say "Menu admin baru: Comic Theme. Pilihan foto/warna disimpan di browser yang mengaturnya."
}

install_v2() {
    local theme_dir="$PANEL_DIR/themes/$THEME_ID"
    local backup_v2="$BACKUP_DIR/v2"
    mkdir -p "$backup_v2"
    if [[ ! -f "$backup_v2/initial-state-saved" ]]; then
        mkdir -p "$backup_v2/public-assets"
        if [[ -f "$PANEL_DIR/public/assets/theme.css" ]]; then
            cp -a "$PANEL_DIR/public/assets/theme.css" "$backup_v2/public-assets/theme.css"
            touch "$backup_v2/theme-css-existed"
        fi
        if [[ -d "$PANEL_DIR/public/assets/theme" ]]; then
            cp -a "$PANEL_DIR/public/assets/theme" "$backup_v2/public-assets/theme"
            touch "$backup_v2/theme-assets-existed"
        fi
        if [[ -d "$theme_dir" ]]; then
            cp -a "$theme_dir" "$backup_v2/previous-theme-dir"
            touch "$backup_v2/theme-dir-existed"
        fi
        touch "$backup_v2/initial-state-saved"
    fi
    say "Menyiapkan tema native Pterodactyl 2.x..."
    mkdir -p "$theme_dir"
    fetch_file "theme-v2/theme.json" "$theme_dir/theme.json"
    fetch_file "theme-v2/tokens.css" "$theme_dir/tokens.css"
    chmod 755 "$PANEL_DIR/themes" "$theme_dir"
    chmod 644 "$theme_dir/theme.json" "$theme_dir/tokens.css"
    (cd "$PANEL_DIR" && php artisan p:theme:apply "$THEME_ID") || die "Perintah p:theme:apply gagal. Backup tersedia di $BACKUP_DIR."
    printf 'v2\n' > "$BACKUP_DIR/method"
    ok "Tema native $THEME_NAME berhasil diterapkan melalui sistem tema bawaan."
    warn "Panel 2.x menggunakan token tema native; menu pengaturan foto browser khusus v1 belum disertakan pada jalur 2.x."
}

say "Panel terdeteksi: $PANEL_DIR"
loading "Menyiapkan tema"
if (cd "$PANEL_DIR" && php artisan list --raw 2>/dev/null | grep -q 'p:theme:apply'); then
    install_v2
else
    install_v1
fi

cat <<EOM

Selesai.
- Tema: $THEME_NAME ($THEME_VERSION)
- Panel: $PANEL_DIR
- Backup: $BACKUP_DIR
- Refresh browser: Ctrl + F5 / hapus cache browser bila tampilan lama masih tersimpan.
- Uninstall: bash uninstall.sh (dari repository atau lokasi file installer).

EOM
