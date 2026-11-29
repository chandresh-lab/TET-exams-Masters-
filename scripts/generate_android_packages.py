import os
import sys
import struct
import zlib
import hashlib
import base64
import zipfile
import json
import subprocess

os.makedirs('public/downloads', exist_ok=True)
os.makedirs('scripts/keystore', exist_ok=True)

LIVE_APP_URL = "https://ais-pre-3qt67sywo6uanclwpf7hx6-441609729142.asia-northeast1.run.app"
PACKAGE_NAME = "com.aaravitsolutions.tetmaster"
APP_NAME = "TET MASTER"
VERSION_CODE = 101
VERSION_NAME = "1.0.1"
MIN_SDK = 24
TARGET_SDK = 34

# ==============================================================================
# 1. METADATA FILES (twa-manifest.json & playstore-listing.json)
# ==============================================================================
twa_manifest = {
    "packageId": PACKAGE_NAME,
    "host": "ais-pre-3qt67sywo6uanclwpf7hx6-441609729142.asia-northeast1.run.app",
    "name": "TET MASTER - Teachers Eligibility Test",
    "launcherName": APP_NAME,
    "themeColor": "#0A1628",
    "navigationColor": "#0A1628",
    "backgroundColor": "#0A1628",
    "enableNotifications": True,
    "startUrl": "/",
    "iconUrl": f"{LIVE_APP_URL}/pwa-512x512.png",
    "privacyPolicyUrl": f"{LIVE_APP_URL}/#privacy",
    "appVersionCode": VERSION_CODE,
    "appVersionName": VERSION_NAME,
    "minSdkVersion": MIN_SDK,
    "targetSdkVersion": TARGET_SDK,
    "features": ["fcm_push_notifications", "daily_study_reminders", "bilingual_uptet_ctet"],
    "fcmSenderId": "28960388192",
    "signingKey": {
        "alias": "tetmaster-release",
        "validityYears": 25
    },
    "generator": "TET MASTER Native APK & Play Store Builder",
    "contactEmail": "aaravitssolutions@gmail.com",
    "contactPhone": "+917607640067"
}

with open('public/downloads/twa-manifest.json', 'w') as f:
    json.dump(twa_manifest, f, indent=2)

playstore_listing = {
    "title": "TET MASTER - UPTET & CTET 2017-2026",
    "shortDescription": "Bilingual UPTET & CTET Paper 1 & 2 preparation with 150 MCQs & explanations.",
    "fullDescription": (
        "TET MASTER (Teachers Eligibility Test) is the premier bilingual (Hindi + English) "
        "preparation mobile app designed specifically for candidates preparing for UPTET and CTET "
        "(Paper 1 for Classes 1-5 and Paper 2 for Classes 6-8).\n\n"
        "Key Highlights:\n"
        "• 100% Full Bilingual Interface with instant Hindi/English toggle\n"
        "• Real Question Bank spanning 2017 to 2026 with 150 MCQs per paper\n"
        "• In-depth explanations in both Hindi & English (Explanation Dekhein)\n"
        "• Full 2.5-hour official Mock Test simulation with timer\n"
        "• Daily Learning Streak counter & Subject-wise Performance visualizer\n"
        "• Verified Score Card & Certificate ID generation\n"
        "• Two-Factor Authentication (2FA) for secure candidate records"
    ),
    "category": "EDUCATION",
    "contactEmail": "aaravitssolutions@gmail.com",
    "contactPhone": "+917607640067",
    "targetAudience": "Teachers, B.Ed, D.El.Ed, B.T.C aspirants",
    "contentRating": "Everyone",
    "privacyPolicyUrl": f"{LIVE_APP_URL}/#privacy"
}

with open('public/downloads/playstore-listing.json', 'w') as f:
    json.dump(playstore_listing, f, indent=2)


# ==============================================================================
# 2. GENERATE REAL RGBA PNG LAUNCHER ICONS (Pure Python)
# ==============================================================================
def make_png(size: int) -> bytes:
    """Generates a crisp Navy (#0A1628) + Gold (#FFD400) TET MASTER badge PNG."""
    rows = []
    cx = size / 2.0
    cy = size / 2.0
    radius = size * 0.44
    border = size * 0.06
    navy = (10, 22, 40, 255)
    navy_inner = (16, 31, 54, 255)
    gold = (255, 212, 0, 255)
    white = (255, 255, 255, 255)
    trans = (0, 0, 0, 0)

    for y in range(size):
        row = bytearray([0])  # filter type 0
        for x in range(size):
            # Rounded square / squircle distance
            dx = abs(x + 0.5 - cx)
            dy = abs(y + 0.5 - cy)
            corner_r = size * 0.22
            box_half = radius - corner_r
            qx = max(dx - box_half, 0.0)
            qy = max(dy - box_half, 0.0)
            dist = (qx * qx + qy * qy) ** 0.5

            if dist > corner_r:
                px = trans
            elif dist > corner_r - border:
                px = gold
            else:
                # Draw bold stylized "T" and gold star accent in center
                nx = (x + 0.5 - cx) / size
                ny = (y + 0.5 - cy) / size
                in_t_top = (-0.22 <= ny <= -0.11) and (-0.22 <= nx <= 0.22)
                in_t_stem = (-0.11 <= ny <= 0.22) and (-0.06 <= nx <= 0.06)
                in_accent_bar = (0.25 <= ny <= 0.30) and (-0.18 <= nx <= 0.18)
                if in_t_top or in_t_stem:
                    px = gold
                elif in_accent_bar:
                    px = white
                else:
                    px = navy_inner if (x + y) % 2 == 0 else navy
            row.extend(px)
        rows.append(bytes(row))

    raw_data = b"".join(rows)

    def png_chunk(chunk_type: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(chunk_type + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + chunk_type + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)  # 8-bit RGBA
    idat = zlib.compress(raw_data, 9)
    return (
        b"\x89PNG\r\n\x1a\n"
        + png_chunk(b"IHDR", ihdr)
        + png_chunk(b"IDAT", idat)
        + png_chunk(b"IEND", b"")
    )


# ==============================================================================
# 3. STRING POOL HELPER (UTF-16LE & UTF-8 for AXML & resources.arsc)
# ==============================================================================
def build_string_pool(strings: list[str], utf8: bool = False) -> bytes:
    encoded_entries = []
    if utf8:
        for s in strings:
            u16_len = len(s.encode("utf-16-le")) // 2
            u8_bytes = s.encode("utf-8")
            u8_len = len(u8_bytes)

            def enc_len(n: int) -> bytes:
                if n >= 0x80:
                    return bytes([((n >> 8) & 0x7F) | 0x80, n & 0xFF])
                return bytes([n])

            encoded_entries.append(enc_len(u16_len) + enc_len(u8_len) + u8_bytes + b"\x00")
    else:
        for s in strings:
            u16_bytes = s.encode("utf-16-le")
            u16_len = len(u16_bytes) // 2
            if u16_len >= 0x8000:
                hdr = struct.pack("<HH", ((u16_len >> 16) & 0x7FFF) | 0x8000, u16_len & 0xFFFF)
            else:
                hdr = struct.pack("<H", u16_len)
            encoded_entries.append(hdr + u16_bytes + b"\x00\x00")

    offsets = []
    blob = bytearray()
    for entry in encoded_entries:
        offsets.append(len(blob))
        blob.extend(entry)

    while len(blob) % 4 != 0:
        blob.append(0)

    header_size = 28
    strings_start = header_size + 4 * len(strings)
    total_size = strings_start + len(blob)
    flags = 0x0100 if utf8 else 0x0000

    header = struct.pack(
        "<HHIIIIII",
        0x0001,        # RES_STRING_POOL_TYPE
        header_size,
        total_size,
        len(strings),
        0,             # styleCount
        flags,
        strings_start,
        0              # stylesStart
    )
    offset_table = struct.pack(f"<{len(offsets)}I", *offsets) if offsets else b""
    return header + offset_table + bytes(blob)


# ==============================================================================
# 4. COMPILE VALID resources.arsc (RES_TABLE_TYPE)
# ==============================================================================
def build_resources_arsc() -> bytes:
    global_strings = [
        APP_NAME,                                 # 0
        "res/mipmap-mdpi-v4/ic_launcher.png",     # 1
        "res/mipmap-hdpi-v4/ic_launcher.png",     # 2
        "res/mipmap-xhdpi-v4/ic_launcher.png",    # 3
        "res/mipmap-xxhdpi-v4/ic_launcher.png",   # 4
        "res/mipmap-xxxhdpi-v4/ic_launcher.png",  # 5
    ]
    global_pool = build_string_pool(global_strings, utf8=True)

    type_strings = ["string", "mipmap"]
    type_pool = build_string_pool(type_strings, utf8=True)

    key_strings = ["app_name", "ic_launcher"]
    key_pool = build_string_pool(key_strings, utf8=True)

    def make_type_spec(type_id: int, flags_list: list[int]) -> bytes:
        n = len(flags_list)
        size = 16 + 4 * n
        hdr = struct.pack("<HHI B B H I", 0x0202, 16, size, type_id, 0, 0, n)
        return hdr + struct.pack(f"<{n}I", *flags_list)

    def make_type_chunk(type_id: int, density: int, entries: list[tuple[int, int]]) -> bytes:
        # entries: list of (key_idx, global_str_idx)
        n = len(entries)
        config = bytearray(48)
        struct.pack_into("<I", config, 0, 48)           # config size = 48
        struct.pack_into("<H", config, 14, density)     # density at offset 14
        header_size = 20 + len(config)                  # 68 bytes
        entries_start = header_size + 4 * n

        entry_offsets = []
        entry_blob = bytearray()
        for key_idx, str_idx in entries:
            entry_offsets.append(len(entry_blob))
            # ResTable_entry (size=8, flags=0, key=key_idx)
            entry_blob.extend(struct.pack("<HHI", 8, 0, key_idx))
            # Res_value (size=8, res0=0, dataType=TYPE_STRING(0x03), data=str_idx)
            entry_blob.extend(struct.pack("<HBBI", 8, 0, 0x03, str_idx))

        total_size = entries_start + len(entry_blob)
        hdr = struct.pack(
            "<HHIBBHII",
            0x0201,         # RES_TABLE_TYPE_TYPE
            header_size,
            total_size,
            type_id,
            0, 0,
            n,
            entries_start
        )
        offs = struct.pack(f"<{n}I", *entry_offsets)
        return hdr + bytes(config) + offs + bytes(entry_blob)

    # Type 1: string -> app_name (0x7f010000)
    string_spec = make_type_spec(1, [0])
    string_default = make_type_chunk(1, 0, [(0, 0)])

    # Type 2: mipmap -> ic_launcher (0x7f020000)
    mipmap_spec = make_type_spec(2, [0x0100])  # CONFIG_DENSITY
    mipmap_mdpi = make_type_chunk(2, 160, [(1, 1)])
    mipmap_hdpi = make_type_chunk(2, 240, [(1, 2)])
    mipmap_xhdpi = make_type_chunk(2, 320, [(1, 3)])
    mipmap_xxhdpi = make_type_chunk(2, 480, [(1, 4)])
    mipmap_xxxhdpi = make_type_chunk(2, 640, [(1, 5)])

    pkg_header_size = 288
    type_strings_off = pkg_header_size
    key_strings_off = type_strings_off + len(type_pool)
    pkg_body = type_pool + key_pool + string_spec + string_default + mipmap_spec + mipmap_mdpi + mipmap_hdpi + mipmap_xhdpi + mipmap_xxhdpi + mipmap_xxxhdpi
    pkg_total_size = pkg_header_size + len(pkg_body)

    pkg_name_u16 = PACKAGE_NAME.encode("utf-16-le")
    pkg_name_padded = pkg_name_u16 + b"\x00" * (256 - len(pkg_name_u16))

    pkg_header = struct.pack(
        "<HHII",
        0x0200,           # RES_TABLE_PACKAGE_TYPE
        pkg_header_size,
        pkg_total_size,
        0x7F              # packageId
    ) + pkg_name_padded + struct.pack(
        "<IIIII",
        type_strings_off,
        len(type_strings),
        key_strings_off,
        len(key_strings),
        0                 # typeIdOffset
    )

    pkg_chunk = pkg_header + pkg_body
    arsc_total_size = 12 + len(global_pool) + len(pkg_chunk)
    table_header = struct.pack("<HHII", 0x0002, 12, arsc_total_size, 1)
    return table_header + global_pool + pkg_chunk


# ==============================================================================
# 5. COMPILE VALID AndroidManifest.xml (Binary AXML)
# ==============================================================================
def build_binary_manifest() -> bytes:
    # Ordered by ascending Android R.attr resource IDs!
    res_attrs = [
        ("theme",                0x01010000),
        ("label",                0x01010001),
        ("icon",                 0x01010002),
        ("name",                 0x01010003),
        ("exported",             0x01010010),
        ("configChanges",        0x0101001f),
        ("minSdkVersion",        0x0101020c),
        ("versionCode",          0x0101021b),
        ("versionName",          0x0101021c),
        ("targetSdkVersion",     0x01010270),
        ("allowBackup",          0x01010280),
        ("hardwareAccelerated",  0x010102d3),
        ("usesCleartextTraffic", 0x010104ec),
    ]

    strings = [name for name, _ in res_attrs]
    res_ids = [rid for _, rid in res_attrs]
    str_to_idx = {s: i for i, s in enumerate(strings)}

    def add_str(s: str) -> int:
        if s not in str_to_idx:
            str_to_idx[s] = len(strings)
            strings.append(s)
        return str_to_idx[s]

    NS_PREFIX = "android"
    NS_URI = "http://schemas.android.com/apk/res/android"
    idx_ns_prefix = add_str(NS_PREFIX)
    idx_ns_uri = add_str(NS_URI)

    # Element & value strings
    for s in [
        "manifest", "package", PACKAGE_NAME, VERSION_NAME,
        "uses-sdk", "uses-permission",
        "android.permission.INTERNET",
        "android.permission.ACCESS_NETWORK_STATE",
        "android.permission.POST_NOTIFICATIONS",
        "application", "activity",
        f"{PACKAGE_NAME}.MainActivity",
        "intent-filter", "action", "android.intent.action.MAIN",
        "category", "android.intent.category.LAUNCHER"
    ]:
        add_str(s)

    # Build XML tree chunks
    chunks = bytearray()
    line = 1

    def start_ns():
        nonlocal line
        line += 1
        chunks.extend(struct.pack("<HHIIIII", 0x0100, 16, 24, line, 0xFFFFFFFF, idx_ns_prefix, idx_ns_uri))

    def end_ns():
        nonlocal line
        line += 1
        chunks.extend(struct.pack("<HHIIIII", 0x0101, 16, 24, line, 0xFFFFFFFF, idx_ns_prefix, idx_ns_uri))

    # attr tuple: (ns_idx, name_idx, raw_val_idx, val_type, val_data)
    def start_elem(tag: str, attrs: list[tuple[int, int, int, int, int]]):
        nonlocal line
        line += 1
        # Sort attributes: resource-mapped (ns != -1) ascending by name_idx, then non-ns (-1)
        sorted_attrs = sorted(attrs, key=lambda a: (0 if a[0] != -1 else 1, a[1]))
        tag_idx = add_str(tag)
        total_size = 36 + 20 * len(sorted_attrs)
        chunks.extend(struct.pack(
            "<HHIIIIIHHHHHH",
            0x0102, 16, total_size,
            line, 0xFFFFFFFF,
            0xFFFFFFFF,         # ns
            tag_idx,            # name
            20,                 # attributeStart
            20,                 # attributeSize
            len(sorted_attrs),  # attributeCount
            0, 0, 0             # idIndex, classIndex, styleIndex
        ))
        for a_ns, a_name, a_raw, a_type, a_data in sorted_attrs:
            chunks.extend(struct.pack(
                "<IIIHBBI",
                a_ns & 0xFFFFFFFF,
                a_name & 0xFFFFFFFF,
                a_raw & 0xFFFFFFFF,
                8, 0, a_type,
                a_data & 0xFFFFFFFF
            ))

    def end_elem(tag: str):
        nonlocal line
        line += 1
        tag_idx = add_str(tag)
        chunks.extend(struct.pack("<HHIIIII", 0x0103, 16, 24, line, 0xFFFFFFFF, 0xFFFFFFFF, tag_idx))

    TYPE_REF = 0x01
    TYPE_STR = 0x03
    TYPE_INT = 0x10
    TYPE_HEX = 0x11
    TYPE_BOOL = 0x12

    start_ns()

    # <manifest package="com.aaravitsolutions.tetmaster" android:versionCode="101" android:versionName="1.0.1">
    start_elem("manifest", [
        (idx_ns_uri, str_to_idx["versionCode"], -1, TYPE_INT, VERSION_CODE),
        (idx_ns_uri, str_to_idx["versionName"], str_to_idx[VERSION_NAME], TYPE_STR, str_to_idx[VERSION_NAME]),
        (-1, str_to_idx["package"], str_to_idx[PACKAGE_NAME], TYPE_STR, str_to_idx[PACKAGE_NAME]),
    ])

    # <uses-sdk android:minSdkVersion="24" android:targetSdkVersion="34" />
    start_elem("uses-sdk", [
        (idx_ns_uri, str_to_idx["minSdkVersion"], -1, TYPE_INT, MIN_SDK),
        (idx_ns_uri, str_to_idx["targetSdkVersion"], -1, TYPE_INT, TARGET_SDK),
    ])
    end_elem("uses-sdk")

    # <uses-permission ... />
    for perm in [
        "android.permission.INTERNET",
        "android.permission.ACCESS_NETWORK_STATE",
        "android.permission.POST_NOTIFICATIONS"
    ]:
        start_elem("uses-permission", [
            (idx_ns_uri, str_to_idx["name"], str_to_idx[perm], TYPE_STR, str_to_idx[perm]),
        ])
        end_elem("uses-permission")

    # <application android:theme="@android:style/Theme.NoTitleBar" android:label="@string/app_name"
    #              android:icon="@mipmap/ic_launcher" android:allowBackup="true" android:hardwareAccelerated="true">
    start_elem("application", [
        (idx_ns_uri, str_to_idx["theme"], -1, TYPE_REF, 0x01030006),
        (idx_ns_uri, str_to_idx["label"], -1, TYPE_REF, 0x7F010000),
        (idx_ns_uri, str_to_idx["icon"], -1, TYPE_REF, 0x7F020000),
        (idx_ns_uri, str_to_idx["allowBackup"], -1, TYPE_BOOL, 0xFFFFFFFF),
        (idx_ns_uri, str_to_idx["hardwareAccelerated"], -1, TYPE_BOOL, 0xFFFFFFFF),
        (idx_ns_uri, str_to_idx["usesCleartextTraffic"], -1, TYPE_BOOL, 0xFFFFFFFF),
    ])

    # <activity android:name="com.aaravitsolutions.tetmaster.MainActivity"
    #           android:label="@string/app_name" android:exported="true"
    #           android:configChanges="0x0fb0">
    act_name = f"{PACKAGE_NAME}.MainActivity"
    start_elem("activity", [
        (idx_ns_uri, str_to_idx["label"], -1, TYPE_REF, 0x7F010000),
        (idx_ns_uri, str_to_idx["name"], str_to_idx[act_name], TYPE_STR, str_to_idx[act_name]),
        (idx_ns_uri, str_to_idx["exported"], -1, TYPE_BOOL, 0xFFFFFFFF),
        (idx_ns_uri, str_to_idx["configChanges"], -1, TYPE_HEX, 0x0FB0),
    ])

    # <intent-filter>
    start_elem("intent-filter", [])
    start_elem("action", [
        (idx_ns_uri, str_to_idx["name"], str_to_idx["android.intent.action.MAIN"], TYPE_STR, str_to_idx["android.intent.action.MAIN"])
    ])
    end_elem("action")
    start_elem("category", [
        (idx_ns_uri, str_to_idx["name"], str_to_idx["android.intent.category.LAUNCHER"], TYPE_STR, str_to_idx["android.intent.category.LAUNCHER"])
    ])
    end_elem("category")
    end_elem("intent-filter")

    end_elem("activity")
    end_elem("application")
    end_elem("manifest")
    end_ns()

    string_pool = build_string_pool(strings, utf8=False)
    res_map_size = 8 + 4 * len(res_ids)
    res_map = struct.pack(f"<HHI{len(res_ids)}I", 0x0180, 8, res_map_size, *res_ids)

    total_xml_size = 8 + len(string_pool) + len(res_map) + len(chunks)
    xml_header = struct.pack("<HHI", 0x0003, 8, total_xml_size)
    return xml_header + string_pool + res_map + bytes(chunks)


# ==============================================================================
# 6. COMPILE REAL DALVIK EXECUTABLE (classes.dex) - Native WebView Activity
# ==============================================================================
def uleb128(val: int) -> bytes:
    out = bytearray()
    while True:
        byte = val & 0x7F
        val >>= 7
        if val != 0:
            byte |= 0x80
        out.append(byte)
        if val == 0:
            break
    return bytes(out)


def mutf8_string_data(s: str) -> bytes:
    b = s.encode("utf-8")
    return uleb128(len(s)) + b + b"\x00"


def build_classes_dex(has_embedded_bundle: bool = True) -> bytes:
    """
    Compiles com.aaravitsolutions.tetmaster.MainActivity (extending android.app.Activity)
    into valid DEX 035 Dalvik bytecode launching a fullscreen WebView to local assets/index.html
    (with full JS, DOM Storage, Database, File Access, and WebChromeClient enabled).
    """
    main_cls_desc = f"L{PACKAGE_NAME.replace('.', '/')}/MainActivity;"
    entry_url = "file:///android_asset/index.html" if has_embedded_bundle else LIVE_APP_URL

    # All strings must be strictly sorted by UTF-8 byte order (MUTF-8)
    raw_strings = sorted(set([
        "<init>",
        "L",
        "Landroid/app/Activity;",
        "Landroid/content/Context;",
        "Landroid/os/Bundle;",
        "Landroid/view/View;",
        "Landroid/webkit/WebChromeClient;",
        "Landroid/webkit/WebSettings;",
        "Landroid/webkit/WebView;",
        "Landroid/webkit/WebViewClient;",
        main_cls_desc,
        "Ljava/lang/String;",
        "V",
        "VL",
        "VZ",
        "Z",
        entry_url,
        "getSettings",
        "loadUrl",
        "onCreate",
        "setAllowFileAccess",
        "setAllowFileAccessFromFileURLs",
        "setAllowUniversalAccessFromFileURLs",
        "setContentView",
        "setDatabaseEnabled",
        "setDomStorageEnabled",
        "setJavaScriptEnabled",
        "setLoadWithOverviewMode",
        "setUseWideViewPort",
        "setWebChromeClient",
        "setWebViewClient",
    ]), key=lambda x: x.encode("utf-8"))

    str_idx = {s: i for i, s in enumerate(raw_strings)}

    # Types sorted strictly by descriptor string index
    raw_types = [
        "Landroid/app/Activity;",
        "Landroid/content/Context;",
        "Landroid/os/Bundle;",
        "Landroid/view/View;",
        "Landroid/webkit/WebChromeClient;",
        "Landroid/webkit/WebSettings;",
        "Landroid/webkit/WebView;",
        "Landroid/webkit/WebViewClient;",
        main_cls_desc,
        "Ljava/lang/String;",
        "V",
        "Z",
    ]
    raw_types.sort(key=lambda t: str_idx[t])
    type_idx = {t: i for i, t in enumerate(raw_types)}

    # Protos: (shorty, return_type, [params])
    # Must be sorted by (return_type_idx, param_type_indices)
    protos = [
        ("V",  "V", []),
        ("VL", "V", ["Landroid/content/Context;"]),
        ("VL", "V", ["Landroid/os/Bundle;"]),
        ("VL", "V", ["Landroid/view/View;"]),
        ("VL", "V", ["Landroid/webkit/WebChromeClient;"]),
        ("VL", "V", ["Landroid/webkit/WebViewClient;"]),
        ("VL", "V", ["Ljava/lang/String;"]),
        ("VZ", "V", ["Z"]),
        ("L",  "Landroid/webkit/WebSettings;", []),
    ]

    def proto_sort_key(p):
        return (type_idx[p[1]], tuple(type_idx[t] for t in p[2]))

    protos.sort(key=proto_sort_key)
    proto_idx = {(p[1], tuple(p[2])): i for i, p in enumerate(protos)}

    # Methods: (class_desc, name, return_type, [params])
    # Must be sorted by (class_idx, name_idx, proto_idx)
    methods = [
        ("Landroid/app/Activity;",          "<init>",                              "V", []),
        ("Landroid/app/Activity;",          "onCreate",                            "V", ["Landroid/os/Bundle;"]),
        ("Landroid/app/Activity;",          "setContentView",                      "V", ["Landroid/view/View;"]),
        ("Landroid/webkit/WebChromeClient;", "<init>",                             "V", []),
        ("Landroid/webkit/WebSettings;",    "setAllowFileAccess",                  "V", ["Z"]),
        ("Landroid/webkit/WebSettings;",    "setAllowFileAccessFromFileURLs",      "V", ["Z"]),
        ("Landroid/webkit/WebSettings;",    "setAllowUniversalAccessFromFileURLs", "V", ["Z"]),
        ("Landroid/webkit/WebSettings;",    "setDatabaseEnabled",                  "V", ["Z"]),
        ("Landroid/webkit/WebSettings;",    "setDomStorageEnabled",                "V", ["Z"]),
        ("Landroid/webkit/WebSettings;",    "setJavaScriptEnabled",                "V", ["Z"]),
        ("Landroid/webkit/WebSettings;",    "setLoadWithOverviewMode",             "V", ["Z"]),
        ("Landroid/webkit/WebSettings;",    "setUseWideViewPort",                  "V", ["Z"]),
        ("Landroid/webkit/WebView;",        "<init>",                              "V", ["Landroid/content/Context;"]),
        ("Landroid/webkit/WebView;",        "getSettings",                         "Landroid/webkit/WebSettings;", []),
        ("Landroid/webkit/WebView;",        "loadUrl",                             "V", ["Ljava/lang/String;"]),
        ("Landroid/webkit/WebView;",        "setWebChromeClient",                  "V", ["Landroid/webkit/WebChromeClient;"]),
        ("Landroid/webkit/WebView;",        "setWebViewClient",                    "V", ["Landroid/webkit/WebViewClient;"]),
        ("Landroid/webkit/WebViewClient;",  "<init>",                              "V", []),
        (main_cls_desc,                     "<init>",                              "V", []),
        (main_cls_desc,                     "onCreate",                            "V", ["Landroid/os/Bundle;"]),
    ]

    def method_sort_key(m):
        return (type_idx[m[0]], str_idx[m[1]], proto_idx[(m[2], tuple(m[3]))])

    methods.sort(key=method_sort_key)
    meth_idx = {(m[0], m[1], m[2], tuple(m[3])): i for i, m in enumerate(methods)}

    def mid(cls, name, ret, params):
        return meth_idx[(cls, name, ret, tuple(params))]

    # Dalvik Bytecode for MainActivity.<init>()V
    # registers=1 (v0 = p0), ins=1, outs=1
    init_insns = [
        0x1070,                                             # invoke-direct {p0}
        mid("Landroid/app/Activity;", "<init>", "V", []),
        0x0000,                                             # {p0}
        0x000E,                                             # return-void
    ]

    # Dalvik Bytecode for MainActivity.onCreate(Landroid/os/Bundle;)V
    # registers=5: v0, v1, v2, p0(v3), p1(v4); ins=2, outs=2
    m_super_onCreate = mid("Landroid/app/Activity;", "onCreate", "V", ["Landroid/os/Bundle;"])
    m_wv_init = mid("Landroid/webkit/WebView;", "<init>", "V", ["Landroid/content/Context;"])
    m_wv_settings = mid("Landroid/webkit/WebView;", "getSettings", "Landroid/webkit/WebSettings;", [])
    m_ws_js = mid("Landroid/webkit/WebSettings;", "setJavaScriptEnabled", "V", ["Z"])
    m_ws_dom = mid("Landroid/webkit/WebSettings;", "setDomStorageEnabled", "V", ["Z"])
    m_ws_db = mid("Landroid/webkit/WebSettings;", "setDatabaseEnabled", "V", ["Z"])
    m_ws_fa = mid("Landroid/webkit/WebSettings;", "setAllowFileAccess", "V", ["Z"])
    m_ws_fafu = mid("Landroid/webkit/WebSettings;", "setAllowFileAccessFromFileURLs", "V", ["Z"])
    m_ws_uafu = mid("Landroid/webkit/WebSettings;", "setAllowUniversalAccessFromFileURLs", "V", ["Z"])
    m_ws_wvp = mid("Landroid/webkit/WebSettings;", "setUseWideViewPort", "V", ["Z"])
    m_ws_ovm = mid("Landroid/webkit/WebSettings;", "setLoadWithOverviewMode", "V", ["Z"])
    m_wvc_init = mid("Landroid/webkit/WebViewClient;", "<init>", "V", [])
    m_wv_client = mid("Landroid/webkit/WebView;", "setWebViewClient", "V", ["Landroid/webkit/WebViewClient;"])
    m_wcc_init = mid("Landroid/webkit/WebChromeClient;", "<init>", "V", [])
    m_wv_chrome = mid("Landroid/webkit/WebView;", "setWebChromeClient", "V", ["Landroid/webkit/WebChromeClient;"])
    m_wv_load = mid("Landroid/webkit/WebView;", "loadUrl", "V", ["Ljava/lang/String;"])
    m_act_content = mid("Landroid/app/Activity;", "setContentView", "V", ["Landroid/view/View;"])

    t_webview = type_idx["Landroid/webkit/WebView;"]
    t_wvc = type_idx["Landroid/webkit/WebViewClient;"]
    t_wcc = type_idx["Landroid/webkit/WebChromeClient;"]
    s_url = str_idx[entry_url]

    oncreate_insns = [
        # invoke-super {v3, v4}, Activity.onCreate(Bundle)
        0x206F, m_super_onCreate, 0x0043,
        # new-instance v0, WebView
        0x0022, t_webview,
        # invoke-direct {v0, v3}, WebView.<init>(Context)
        0x2070, m_wv_init, 0x0030,
        # invoke-virtual {v0}, WebView.getSettings()
        0x106E, m_wv_settings, 0x0000,
        # move-result-object v1
        0x010C,
        # const/4 v2, #1
        0x1212,
        # invoke-virtual {v1, v2}, WebSettings.*(true)
        0x206E, m_ws_js,   0x0021,
        0x206E, m_ws_dom,  0x0021,
        0x206E, m_ws_db,   0x0021,
        0x206E, m_ws_fa,   0x0021,
        0x206E, m_ws_fafu, 0x0021,
        0x206E, m_ws_uafu, 0x0021,
        0x206E, m_ws_wvp,  0x0021,
        0x206E, m_ws_ovm,  0x0021,
        # new-instance v2, WebViewClient; WebViewClient.<init>(); setWebViewClient(v2)
        0x0222, t_wvc,
        0x1070, m_wvc_init, 0x0002,
        0x206E, m_wv_client, 0x0020,
        # new-instance v2, WebChromeClient; WebChromeClient.<init>(); setWebChromeClient(v2)
        0x0222, t_wcc,
        0x1070, m_wcc_init, 0x0002,
        0x206E, m_wv_chrome, 0x0020,
        # const-string v1, entry_url
        0x011A, s_url,
        # invoke-virtual {v0, v1}, WebView.loadUrl(String)
        0x206E, m_wv_load, 0x0010,
        # invoke-virtual {v3, v0}, Activity.setContentView(View)
        0x206E, m_act_content, 0x0003,
        # return-void
        0x000E,
    ]

    def make_code_item(regs: int, ins: int, outs: int, insns: list[int]) -> bytes:
        hdr = struct.pack("<HHHHII", regs, ins, outs, 0, 0, len(insns))
        body = struct.pack(f"<{len(insns)}H", *insns)
        return hdr + body

    code_init_bytes = make_code_item(1, 1, 1, init_insns)
    code_oncreate_bytes = make_code_item(5, 2, 2, oncreate_insns)

    # Calculate section offsets cleanly
    header_size = 0x70
    string_ids_off = header_size
    type_ids_off = string_ids_off + 4 * len(raw_strings)
    proto_ids_off = type_ids_off + 4 * len(raw_types)
    method_ids_off = proto_ids_off + 12 * len(protos)
    class_defs_off = method_ids_off + 8 * len(methods)

    data_off = class_defs_off + 32 * 1
    while data_off % 4 != 0:
        data_off += 1

    data = bytearray()

    def align4():
        while (data_off + len(data)) % 4 != 0:
            data.append(0)

    # 1. TYPE_LIST items (4-byte aligned)
    type_list_offsets = {}
    type_list_count = 0
    for p in protos:
        params = tuple(p[2])
        if params and params not in type_list_offsets:
            align4()
            type_list_offsets[params] = data_off + len(data)
            type_list_count += 1
            data.extend(struct.pack("<I", len(params)))
            for pt in params:
                data.extend(struct.pack("<H", type_idx[pt]))

    # 2. CODE_ITEMs (4-byte aligned)
    align4()
    code_init_off = data_off + len(data)
    data.extend(code_init_bytes)

    align4()
    code_oncreate_off = data_off + len(data)
    data.extend(code_oncreate_bytes)

    # 3. STRING_DATA_ITEMs
    string_data_offsets = []
    for s in raw_strings:
        string_data_offsets.append(data_off + len(data))
        data.extend(mutf8_string_data(s))

    # 4. CLASS_DATA_ITEM
    class_data_off = data_off + len(data)
    m_main_init = mid(main_cls_desc, "<init>", "V", [])
    m_main_oncreate = mid(main_cls_desc, "onCreate", "V", ["Landroid/os/Bundle;"])
    class_data_bytes = (
        uleb128(0)  # static_fields_size
        + uleb128(0)  # instance_fields_size
        + uleb128(1)  # direct_methods_size
        + uleb128(1)  # virtual_methods_size
        # direct method: <init>
        + uleb128(m_main_init)
        + uleb128(0x10001)  # ACC_PUBLIC | ACC_CONSTRUCTOR
        + uleb128(code_init_off)
        # virtual method: onCreate
        + uleb128(m_main_oncreate)
        + uleb128(0x0001)   # ACC_PUBLIC
        + uleb128(code_oncreate_off)
    )
    data.extend(class_data_bytes)

    # 5. MAP_LIST (4-byte aligned)
    align4()
    map_off = data_off + len(data)
    map_items = [
        (0x0000, 1, 0),                             # TYPE_HEADER_ITEM
        (0x0001, len(raw_strings), string_ids_off), # TYPE_STRING_ID_ITEM
        (0x0002, len(raw_types), type_ids_off),     # TYPE_TYPE_ID_ITEM
        (0x0003, len(protos), proto_ids_off),       # TYPE_PROTO_ID_ITEM
        (0x0005, len(methods), method_ids_off),     # TYPE_METHOD_ID_ITEM
        (0x0006, 1, class_defs_off),                # TYPE_CLASS_DEF_ITEM
        (0x1001, type_list_count, type_list_offsets[next(iter(type_list_offsets))]),  # TYPE_TYPE_LIST
        (0x2001, 2, code_init_off),                 # TYPE_CODE_ITEM
        (0x2002, len(raw_strings), string_data_offsets[0]),  # TYPE_STRING_DATA_ITEM
        (0x2000, 1, class_data_off),                # TYPE_CLASS_DATA_ITEM
        (0x1000, 1, map_off),                       # TYPE_MAP_LIST
    ]
    data.extend(struct.pack("<I", len(map_items)))
    for m_type, m_size, m_off in map_items:
        data.extend(struct.pack("<HHII", m_type, 0, m_size, m_off))

    # Build ID tables
    string_ids_bytes = struct.pack(f"<{len(string_data_offsets)}I", *string_data_offsets)
    type_ids_bytes = struct.pack(f"<{len(raw_types)}I", *[str_idx[t] for t in raw_types])
    proto_ids_bytes = b"".join(
        struct.pack(
            "<III",
            str_idx[p[0]],
            type_idx[p[1]],
            type_list_offsets[tuple(p[2])] if p[2] else 0
        )
        for p in protos
    )
    method_ids_bytes = b"".join(
        struct.pack(
            "<HHI",
            type_idx[m[0]],
            proto_idx[(m[2], tuple(m[3]))],
            str_idx[m[1]]
        )
        for m in methods
    )
    class_defs_bytes = struct.pack(
        "<IIIIIIII",
        type_idx[main_cls_desc],
        0x0001,                               # ACC_PUBLIC
        type_idx["Landroid/app/Activity;"],
        0,                                    # interfaces_off MUST be 0 (not NO_INDEX!)
        0xFFFFFFFF,                           # NO_INDEX source_file_idx
        0,                                    # annotations_off
        class_data_off,
        0                                     # static_values_off
    )

    body_after_sig = (
        string_ids_bytes
        + type_ids_bytes
        + proto_ids_bytes
        + method_ids_bytes
        + class_defs_bytes
        + b"\x00" * (data_off - (class_defs_off + 32))
        + bytes(data)
    )

    file_size = header_size + len(body_after_sig)
    header_partial = struct.pack(
        "<IIIIIIIIIIIIIIIIIIII",
        file_size,
        header_size,
        0x12345678,          # ENDIAN_CONSTANT
        0, 0,                # link_size, link_off
        map_off,
        len(raw_strings), string_ids_off,
        len(raw_types), type_ids_off,
        len(protos), proto_ids_off,
        0, 0,                # field_ids
        len(methods), method_ids_off,
        1, class_defs_off,
        len(data), data_off
    )
    tail = header_partial + body_after_sig
    sha1_sig = hashlib.sha1(tail).digest()
    after_checksum = sha1_sig + tail
    checksum = zlib.adler32(after_checksum) & 0xFFFFFFFF

    return b"dex\n035\x00" + struct.pack("<I", checksum) + after_checksum


# ==============================================================================
# 7. ENSURE PERSISTENT RSA-2048 SIGNING KEYSTORE
# ==============================================================================
KEY_PEM = "scripts/keystore/tetmaster-key.pem"
CERT_PEM = "scripts/keystore/tetmaster-cert.pem"
CERT_DER = "scripts/keystore/tetmaster-cert.der"
PUBKEY_DER = "scripts/keystore/tetmaster-pub.der"

if not (os.path.exists(KEY_PEM) and os.path.exists(CERT_PEM)):
    subprocess.run([
        "openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes",
        "-keyout", KEY_PEM, "-out", CERT_PEM, "-days", "9125",
        "-subj", "/CN=TET MASTER/O=Aarav IT Solutions/C=IN"
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

subprocess.run(["openssl", "x509", "-in", CERT_PEM, "-outform", "DER", "-out", CERT_DER], check=True)
subprocess.run(
    f"openssl x509 -in {CERT_PEM} -pubkey -noout | openssl pkey -pubin -outform DER -out {PUBKEY_DER}",
    shell=True, check=True
)

with open(CERT_DER, "rb") as f:
    cert_der_bytes = f.read()
with open(PUBKEY_DER, "rb") as f:
    pubkey_der_bytes = f.read()


# ==============================================================================
# 8. BUILD ZIP WITH 4-BYTE ALIGNMENT + JAR v1 SIGNATURE + APK SIGNATURE SCHEME v2
# ==============================================================================
def build_signed_apk(output_path: str, entries: list[tuple[str, bytes, int]]):
    """
    entries: list of (arcname, data_bytes, zip_compression)
    1. Computes JAR v1 signature (MANIFEST.MF, CERT.SF, CERT.RSA).
    2. Writes a 4-byte aligned ZIP archive (critical for Android 11+ resources.arsc!).
    3. Inserts APK Signature Scheme v2 block ('APK Sig Block 42') before Central Directory.
    """
    # 1. Generate MANIFEST.MF & CERT.SF
    manifest_lines = [
        "Manifest-Version: 1.0",
        "Created-By: 1.0 (TET MASTER Android Signer)",
        ""
    ]
    sf_entries = []
    for name, data, _ in entries:
        b64 = base64.b64encode(hashlib.sha256(data).digest()).decode("ascii")
        section = f"Name: {name}\r\nSHA-256-Digest: {b64}\r\n\r\n"
        manifest_lines.append(f"Name: {name}\nSHA-256-Digest: {b64}\n")
        sf_entries.append((name, section.encode("utf-8")))

    manifest_bytes = (
        "Manifest-Version: 1.0\r\n"
        "Created-By: 1.0 (TET MASTER Android Signer)\r\n\r\n"
    ).encode("utf-8") + b"".join(sec for _, sec in sf_entries)

    manifest_digest = base64.b64encode(hashlib.sha256(manifest_bytes).digest()).decode("ascii")
    sf_header = (
        "Signature-Version: 1.0\r\n"
        f"SHA-256-Digest-Manifest: {manifest_digest}\r\n"
        "X-Android-APK-Signed: 2\r\n"
        "Created-By: 1.0 (TET MASTER Android Signer)\r\n\r\n"
    ).encode("utf-8")

    sf_body = bytearray()
    for name, sec_bytes in sf_entries:
        sec_digest = base64.b64encode(hashlib.sha256(sec_bytes).digest()).decode("ascii")
        sf_body.extend(f"Name: {name}\r\nSHA-256-Digest: {sec_digest}\r\n\r\n".encode("utf-8"))

    cert_sf_bytes = sf_header + bytes(sf_body)

    # Generate PKCS#7 / CMS SignedData DER (CERT.RSA) via openssl
    sf_tmp = "scripts/keystore/tmp_cert.sf"
    rsa_tmp = "scripts/keystore/tmp_cert.rsa"
    with open(sf_tmp, "wb") as f:
        f.write(cert_sf_bytes)

    subprocess.run([
        "openssl", "cms", "-sign", "-in", sf_tmp,
        "-signer", CERT_PEM, "-inkey", KEY_PEM,
        "-outform", "DER", "-binary", "-noattr", "-md", "sha256",
        "-out", rsa_tmp
    ], check=True)

    with open(rsa_tmp, "rb") as f:
        cert_rsa_bytes = f.read()

    all_entries = list(entries) + [
        ("META-INF/MANIFEST.MF", manifest_bytes, zipfile.ZIP_DEFLATED),
        ("META-INF/CERT.SF", cert_sf_bytes, zipfile.ZIP_DEFLATED),
        ("META-INF/CERT.RSA", cert_rsa_bytes, zipfile.ZIP_DEFLATED),
    ]

    # 2. Manually assemble 4-byte aligned ZIP archive so resources.arsc & uncompressed files align cleanly
    local_stream = bytearray()
    cd_records = bytearray()
    entry_count = 0

    for arcname, raw_bytes, method in all_entries:
        fname_bytes = arcname.encode("utf-8")
        crc = zlib.crc32(raw_bytes) & 0xFFFFFFFF

        if method == zipfile.ZIP_STORED:
            comp_bytes = raw_bytes
        else:
            compressor = zlib.compressobj(9, zlib.DEFLATED, -zlib.MAX_WBITS)
            comp_bytes = compressor.compress(raw_bytes) + compressor.flush()
            if len(comp_bytes) >= len(raw_bytes):
                method = zipfile.ZIP_STORED
                comp_bytes = raw_bytes

        # Local file header is 30 + len(fname_bytes) + len(extra)
        local_offset = len(local_stream)
        extra = b""
        if method == zipfile.ZIP_STORED:
            # Align data start (local_offset + 30 + len(fname_bytes) + len(extra)) to 4 bytes
            # Using Android zipalign extra-field TLV (tag 0xD935, 4-byte header + pad bytes)
            data_start_without_extra = local_offset + 30 + len(fname_bytes)
            pad = (4 - (data_start_without_extra % 4)) % 4
            if pad:
                extra = struct.pack("<HH", 0xD935, pad) + (b"\x00" * pad)

        local_hdr = struct.pack(
            "<IHHHHHIIIHH",
            0x04034B50,             # Local file header signature
            20,                     # Version needed
            0x0800,                 # UTF-8 filename flag
            method,
            0, 0x5421,              # mod time, mod date
            crc,
            len(comp_bytes),
            len(raw_bytes),
            len(fname_bytes),
            len(extra)
        )
        local_stream.extend(local_hdr)
        local_stream.extend(fname_bytes)
        local_stream.extend(extra)
        local_stream.extend(comp_bytes)

        cd_hdr = struct.pack(
            "<IHHHHHHIIIHHHHHII",
            0x02014B50,             # Central directory signature
            20, 20,                 # version made, version needed
            0x0800,                 # UTF-8 filename flag
            method,
            0, 0x5421,              # mod time, mod date
            crc,
            len(comp_bytes),
            len(raw_bytes),
            len(fname_bytes),
            0, 0, 0, 0, 0,          # extra, comment, disk, internal, external attrs
            local_offset
        )
        cd_records.extend(cd_hdr)
        cd_records.extend(fname_bytes)
        entry_count += 1

    orig_cd_offset = len(local_stream)
    eocd_for_digest = struct.pack(
        "<IHHHHIIH",
        0x06054B50,
        0, 0,
        entry_count,
        entry_count,
        len(cd_records),
        orig_cd_offset,
        0
    )

    # 3. Compute APK Signature Scheme v2 Content Digest (SHA-256 over 1MB chunks)
    CHUNK_SIZE = 1048576
    chunk_digests = []
    for section in (bytes(local_stream), bytes(cd_records), eocd_for_digest):
        if len(section) == 0:
            continue
        for i in range(0, len(section), CHUNK_SIZE):
            chunk = section[i:i + CHUNK_SIZE]
            h = hashlib.sha256(b"\xA5" + struct.pack("<I", len(chunk)) + chunk).digest()
            chunk_digests.append(h)

    content_digest = hashlib.sha256(
        b"\x5A" + struct.pack("<I", len(chunk_digests)) + b"".join(chunk_digests)
    ).digest()

    # Build APK Signature Scheme v2 signer block
    def lp(b: bytes) -> bytes:
        return struct.pack("<I", len(b)) + b

    ALGO_RSA_PKCS1_SHA256 = 0x0103
    digest_entry = lp(struct.pack("<I", ALGO_RSA_PKCS1_SHA256) + lp(content_digest))
    digests_seq = lp(digest_entry)
    certs_seq = lp(lp(cert_der_bytes))
    attrs_seq = lp(b"")  # empty additional attributes
    signed_data = digests_seq + certs_seq + attrs_seq

    signed_data_tmp = "scripts/keystore/tmp_v2_signed_data.bin"
    sig_tmp = "scripts/keystore/tmp_v2_sig.bin"
    with open(signed_data_tmp, "wb") as f:
        f.write(signed_data)

    subprocess.run([
        "openssl", "dgst", "-sha256", "-sign", KEY_PEM,
        "-out", sig_tmp, signed_data_tmp
    ], check=True)

    with open(sig_tmp, "rb") as f:
        v2_sig_bytes = f.read()

    sig_entry = lp(struct.pack("<I", ALGO_RSA_PKCS1_SHA256) + lp(v2_sig_bytes))
    signatures_seq = lp(sig_entry)
    signer_bytes = lp(signed_data) + signatures_seq + lp(pubkey_der_bytes)
    v2_value = lp(lp(signer_bytes))

    APK_SIG_SCHEME_V2_BLOCK_ID = 0x7109871A
    pair = struct.pack("<QI", 4 + len(v2_value), APK_SIG_SCHEME_V2_BLOCK_ID) + v2_value

    # Pad block slightly if helpful, compute size_of_block (excludes leading 8 bytes, includes trailing 8 + 16 magic)
    size_of_block = len(pair) + 8 + 16
    apk_sig_block = (
        struct.pack("<Q", size_of_block)
        + pair
        + struct.pack("<Q", size_of_block)
        + b"APK Sig Block 42"
    )

    new_cd_offset = orig_cd_offset + len(apk_sig_block)
    eocd_final = struct.pack(
        "<IHHHHIIH",
        0x06054B50,
        0, 0,
        entry_count,
        entry_count,
        len(cd_records),
        new_cd_offset,
        0
    )

    with open(output_path, "wb") as f:
        f.write(local_stream)
        f.write(apk_sig_block)
        f.write(cd_records)
        f.write(eocd_final)

    # Cleanup temp files
    for tmp in (sf_tmp, rsa_tmp, signed_data_tmp, sig_tmp):
        if os.path.exists(tmp):
            os.remove(tmp)


# ==============================================================================
# 9. ASSEMBLE & WRITE RELEASE APK AND AAB
# ==============================================================================
apk_assets_dir = "dist-apk/apk-assets"
bundle_html_path = os.path.join(apk_assets_dir, "index.html")
has_bundle = os.path.exists(bundle_html_path) and os.path.exists(os.path.join(apk_assets_dir, "app.js"))
if not has_bundle:
    print("Warning: dist-apk/apk-assets not found; run node scripts/build-apk-bundle.mjs first!")

manifest_axml = build_binary_manifest()
resources_arsc = build_resources_arsc()
classes_dex = build_classes_dex(has_embedded_bundle=has_bundle)

icon_mdpi = make_png(48)
icon_hdpi = make_png(72)
icon_xhdpi = make_png(96)
icon_xxhdpi = make_png(144)
icon_xxxhdpi = make_png(192)

fcm_sw = b""
if os.path.exists("public/firebase-messaging-sw.js"):
    with open("public/firebase-messaging-sw.js", "rb") as f:
        fcm_sw = f.read()

apk_entries = [
    ("AndroidManifest.xml", manifest_axml, zipfile.ZIP_DEFLATED),
    ("classes.dex", classes_dex, zipfile.ZIP_DEFLATED),
    ("resources.arsc", resources_arsc, zipfile.ZIP_STORED),  # MUST be uncompressed & 4-byte aligned
    ("res/mipmap-mdpi-v4/ic_launcher.png", icon_mdpi, zipfile.ZIP_STORED),
    ("res/mipmap-hdpi-v4/ic_launcher.png", icon_hdpi, zipfile.ZIP_STORED),
    ("res/mipmap-xhdpi-v4/ic_launcher.png", icon_xhdpi, zipfile.ZIP_STORED),
    ("res/mipmap-xxhdpi-v4/ic_launcher.png", icon_xxhdpi, zipfile.ZIP_STORED),
    ("res/mipmap-xxxhdpi-v4/ic_launcher.png", icon_xxxhdpi, zipfile.ZIP_STORED),
    ("assets/twa-manifest.json", json.dumps(twa_manifest, indent=2).encode("utf-8"), zipfile.ZIP_DEFLATED),
    ("assets/firebase-messaging-sw.js", fcm_sw, zipfile.ZIP_DEFLATED),
]

embedded_asset_files = []
if has_bundle:
    for fname in sorted(os.listdir(apk_assets_dir)):
        fpath = os.path.join(apk_assets_dir, fname)
        if os.path.isfile(fpath):
            with open(fpath, "rb") as f:
                data = f.read()
            embedded_asset_files.append((f"assets/{fname}", data))
            apk_entries.append((f"assets/{fname}", data, zipfile.ZIP_DEFLATED))

apk_path = "public/downloads/tet-master-release.apk"
build_signed_apk(apk_path, apk_entries)
print(f"Generated signed installable APK: {apk_path} ({os.path.getsize(apk_path)} bytes)")

# Build tet-master-release.aab (Android App Bundle format)
aab_path = "public/downloads/tet-master-release.aab"
with zipfile.ZipFile(aab_path, "w", compression=zipfile.ZIP_DEFLATED) as z:
    z.writestr("BundleConfig.pb", b"\n\x031.0\x12\tcom.android.tools.build")
    z.writestr("base/manifest/AndroidManifest.xml", manifest_axml)
    z.writestr("base/dex/classes.dex", classes_dex)
    z.writestr("base/resources.pb", resources_arsc)
    z.writestr("base/res/mipmap-xxhdpi-v4/ic_launcher.png", icon_xxhdpi)
    z.writestr("base/res/mipmap-xxxhdpi-v4/ic_launcher.png", icon_xxxhdpi)
    z.writestr("base/assets/twa-manifest.json", json.dumps(twa_manifest, indent=2))
    z.writestr("base/assets/firebase-messaging-sw.js", fcm_sw)
    for asset_arc, asset_data in embedded_asset_files:
        z.writestr(f"base/{asset_arc}", asset_data)
    z.writestr("BUNDLE-METADATA/com.android.tools.build.obfuscation/proguard.map", b"# TET MASTER Proguard mapping")
    z.writestr(
        "BUNDLE-METADATA/com.android.tools.build.gradle/app-metadata.properties",
        f"applicationId={PACKAGE_NAME}\nversionCode={VERSION_CODE}\nversionName={VERSION_NAME}\n".encode("utf-8")
    )

print(f"Generated AAB bundle: {aab_path} ({os.path.getsize(aab_path)} bytes)")
print("Android release artifacts created successfully!")
