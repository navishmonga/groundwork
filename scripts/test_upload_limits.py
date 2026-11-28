import urllib.request
import io
import json
import pypdf

# 1. Login
req = urllib.request.Request(
    "http://localhost:8001/api/auth/login",
    data=json.dumps({"email": "demo@groundwork.ai", "password": "DemoPassword123!"}).encode(),
    headers={"Content-Type": "application/json"},
    method="POST"
)
with urllib.request.urlopen(req) as resp:
    data = json.loads(resp.read().decode())
    token = data["access_token"]
    ws_id = data["user"]["workspace_id"]

print("[+] Successfully logged in as demo user.")

# 2. Test 105 pages PDF limit
writer = pypdf.PdfWriter()
for _ in range(105):
    writer.add_blank_page(width=72, height=72)
buf = io.BytesIO()
writer.write(buf)
pdf_bytes = buf.getvalue()

boundary = "----TestBoundary12345"
parts = [
    f"--{boundary}".encode(),
    b'Content-Disposition: form-data; name="file"; filename="large_105_pages.pdf"',
    b"Content-Type: application/pdf",
    b"",
    pdf_bytes,
    f"--{boundary}--".encode(),
    b""
]
body = b"\r\n".join(parts)

upload_req = urllib.request.Request(
    "http://localhost:8001/api/documents",
    data=body,
    headers={
        "Authorization": f"Bearer {token}",
        "Content-Type": f"multipart/form-data; boundary={boundary}",
        "X-Workspace-Id": ws_id
    },
    method="POST"
)

try:
    urllib.request.urlopen(upload_req)
    print("[-] Error: 105-page PDF was accepted when it should have been rejected!")
except urllib.error.HTTPError as e:
    err_body = e.read().decode()
    print("[+] 100-page limit verification SUCCESS:")
    print(f"    HTTP Status: {e.code}")
    print(f"    Response: {err_body}")

# 3. Test 30MB file size limit
fake_large_bytes = b"0" * (26 * 1024 * 1024)
large_parts = [
    f"--{boundary}".encode(),
    b'Content-Disposition: form-data; name="file"; filename="oversized_file.txt"',
    b"Content-Type: text/plain",
    b"",
    fake_large_bytes,
    f"--{boundary}--".encode(),
    b""
]
large_body = b"\r\n".join(large_parts)

large_req = urllib.request.Request(
    "http://localhost:8001/api/documents",
    data=large_body,
    headers={
        "Authorization": f"Bearer {token}",
        "Content-Type": f"multipart/form-data; boundary={boundary}",
        "X-Workspace-Id": ws_id
    },
    method="POST"
)

try:
    urllib.request.urlopen(large_req)
    print("[-] Error: 26MB file was accepted when it should have been rejected!")
except urllib.error.HTTPError as e:
    err_body = e.read().decode()
    print("[+] 25MB file size limit verification SUCCESS:")
    print(f"    HTTP Status: {e.code}")
    print(f"    Response: {err_body}")

# 4. Test Valid Document Upload within limits
valid_writer = pypdf.PdfWriter()
for _ in range(3):
    valid_writer.add_blank_page(width=72, height=72)
valid_buf = io.BytesIO()
valid_writer.write(valid_buf)
valid_bytes = valid_buf.getvalue()

valid_parts = [
    f"--{boundary}".encode(),
    b'Content-Disposition: form-data; name="file"; filename="valid_3_pages.pdf"',
    b"Content-Type: application/pdf",
    b"",
    valid_bytes,
    f"--{boundary}--".encode(),
    b""
]
valid_body = b"\r\n".join(valid_parts)

valid_req = urllib.request.Request(
    "http://localhost:8001/api/documents",
    data=valid_body,
    headers={
        "Authorization": f"Bearer {token}",
        "Content-Type": f"multipart/form-data; boundary={boundary}",
        "X-Workspace-Id": ws_id
    },
    method="POST"
)

try:
    with urllib.request.urlopen(valid_req) as resp:
        valid_doc = json.loads(resp.read().decode())
        print(f"[+] Valid document upload SUCCESS: {valid_doc['filename']} | Page count: {valid_doc.get('page_count')} | Status: {valid_doc['status']}")
except Exception as e:
    print(f"[-] Valid upload failed: {e}")

