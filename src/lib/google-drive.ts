import "server-only";

async function token() {
  const { GOOGLE_DRIVE_CLIENT_ID: id, GOOGLE_DRIVE_CLIENT_SECRET: secret, GOOGLE_DRIVE_REFRESH_TOKEN: refresh } = process.env;
  if (!id || !secret || !refresh) throw new Error("Google Drive belum dikonfigurasi.");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: "refresh_token" }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Gagal autentikasi Google Drive.");
  return (await response.json() as { access_token: string }).access_token;
}

export async function uploadToDrive(file: File, villageId: string) {
  const access = await token();
  const root = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID;
  if (!root) throw new Error("Folder root Google Drive belum diatur.");
  const q = encodeURIComponent("name='" + villageId + "' and '" + root + "' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false");
  const search = await fetch("https://www.googleapis.com/drive/v3/files?q=" + q + "&fields=files(id)", {
    headers: { Authorization: "Bearer " + access }, cache: "no-store",
  });
  if (!search.ok) throw new Error("Tidak dapat mencari folder desa di Drive.");
  const found = await search.json() as { files?: { id: string }[] };
  let folder = found.files?.[0]?.id;
  if (!folder) {
    const made = await fetch("https://www.googleapis.com/drive/v3/files", {
      method: "POST",
      headers: { Authorization: "Bearer " + access, "content-type": "application/json" },
      body: JSON.stringify({ name: villageId, mimeType: "application/vnd.google-apps.folder", parents: [root] }),
      cache: "no-store",
    });
    if (!made.ok) throw new Error("Tidak dapat membuat folder desa di Drive.");
    folder = (await made.json() as { id: string }).id;
  }
  const boundary = "satudesa_multipart_boundary";
  const head = Buffer.from("--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + JSON.stringify({ name: file.name, parents: [folder] }) + "\r\n--" + boundary + "\r\nContent-Type: " + (file.type || "application/octet-stream") + "\r\n\r\n");
  const tail = Buffer.from("\r\n--" + boundary + "--");
  const bytes = Buffer.from(await file.arrayBuffer());
  const uploaded = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType", {
    method: "POST",
    headers: { Authorization: "Bearer " + access, "Content-Type": "multipart/related; boundary=" + boundary },
    body: Buffer.concat([head, bytes, tail]),
    cache: "no-store",
  });
  if (!uploaded.ok) throw new Error("Upload Google Drive gagal.");
  return await uploaded.json() as { id: string };
}

export async function downloadFromDrive(fileId: string): Promise<Buffer> {
  const access = await token();
  const response = await fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(fileId) + "?alt=media", {
    headers: { Authorization: "Bearer " + access },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Dokumen tidak dapat diunduh dari Google Drive.");
  return Buffer.from(await response.arrayBuffer());
}
