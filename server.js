#!/usr/bin/env node
import express from "express";
import fs from "fs";
import os from "os";
import path from "path";
import {
  S3Client,
  ListBucketsCommand,
  ListObjectsV2Command,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// ponytail: config lives in $HOME so `npx mc-ui` (read-only package cache) works
const DIR = path.join(os.homedir(), ".mc-ui");
const DB = path.join(DIR, "connections.json");
const LEGACY = new URL("./connections.json", import.meta.url).pathname;
const read = (f) => JSON.parse(fs.readFileSync(f));
const load = () =>
  fs.existsSync(DB) ? read(DB) : fs.existsSync(LEGACY) ? read(LEGACY) : [];
const save = (c) => {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(DB, JSON.stringify(c, null, 2));
};

const client = (conn) =>
  new S3Client({
    endpoint: conn.endpoint,
    region: conn.region || "us-east-1",
    credentials: { accessKeyId: conn.accessKey, secretAccessKey: conn.secretKey },
    forcePathStyle: true, // ponytail: path-style works for both MinIO and S3
  });

const testConn = async (conn) => client(conn).send(new ListBucketsCommand({}));

const app = express();

if (process.env.BASIC_AUTH) {
  const expected = "Basic " + Buffer.from(process.env.BASIC_AUTH).toString("base64");
  app.use((req, res, next) => {
    if (req.headers.authorization === expected) return next();
    res.set("WWW-Authenticate", 'Basic realm="minio-client"').status(401).end();
  });
}

app.use(express.json());

app.get("/api/connections", (req, res) => {
  res.json(load().map(({ secretKey, ...c }) => c)); // never leak secrets to UI
});

app.post("/api/connections", async (req, res) => {
  const { name, endpoint, accessKey, secretKey, region } = req.body;
  if (!name || !endpoint || !accessKey || !secretKey)
    return res.status(400).json({ error: "name, endpoint, accessKey, secretKey wajib diisi" });
  const conns = load();
  if (conns.some((c) => c.name === name))
    return res.status(409).json({ error: "nama koneksi sudah ada" });
  const conn = { name, endpoint, accessKey, secretKey, region };
  try {
    await testConn(conn);
  } catch (e) {
    return res.status(400).json({ error: "koneksi gagal: " + (e.message || e.code || e.name) });
  }
  conns.push(conn);
  save(conns);
  res.json({ ok: true });
});

app.put("/api/connections/:name", async (req, res) => {
  const conns = load();
  const old = conns.find((c) => c.name === req.params.name);
  if (!old) return res.status(404).json({ error: "koneksi tidak ditemukan" });
  const { endpoint, accessKey, secretKey, region } = req.body;
  const conn = {
    name: old.name,
    endpoint: endpoint || old.endpoint,
    accessKey: accessKey || old.accessKey,
    secretKey: secretKey || old.secretKey, // kosong = pertahankan secret lama
    region,
  };
  try {
    await testConn(conn);
  } catch (e) {
    return res.status(400).json({ error: "koneksi gagal: " + (e.message || e.code || e.name) });
  }
  save(conns.map((c) => (c.name === old.name ? conn : c)));
  res.json({ ok: true });
});

app.delete("/api/connections/:name", (req, res) => {
  save(load().filter((c) => c.name !== req.params.name));
  res.json({ ok: true });
});

const withConn = (handler) => async (req, res) => {
  const conn = load().find((c) => c.name === req.params.name);
  if (!conn) return res.status(404).json({ error: "koneksi tidak ditemukan" });
  try {
    await handler(client(conn), req, res);
  } catch (e) {
    console.error(`${req.method} ${req.originalUrl}:`, e);
    res.status(500).json({ error: e.message });
  }
};

app.get("/api/connections/:name/buckets", withConn(async (s3, req, res) => {
  const out = await s3.send(new ListBucketsCommand({}));
  res.json((out.Buckets || []).map((b) => b.Name));
}));

app.get("/api/connections/:name/buckets/:bucket/objects", withConn(async (s3, req, res) => {
  const out = await s3.send(new ListObjectsV2Command({
    Bucket: req.params.bucket,
    Prefix: req.query.prefix || "",
    Delimiter: "/",
    ContinuationToken: req.query.token || undefined,
    MaxKeys: 1000,
  }));
  res.json({
    folders: (out.CommonPrefixes || []).map((p) => p.Prefix),
    objects: (out.Contents || []).map((o) => ({
      key: o.Key, size: o.Size, modified: o.LastModified,
    })),
    next: out.NextContinuationToken || null,
  });
}));

app.get("/api/connections/:name/buckets/:bucket/download-url", withConn(async (s3, req, res) => {
  const url = await getSignedUrl(s3,
    new GetObjectCommand({ Bucket: req.params.bucket, Key: req.query.key }),
    { expiresIn: 3600 });
  res.json({ url });
}));

app.put("/api/connections/:name/buckets/:bucket/objects",
  express.raw({ type: "*/*", limit: "1gb" }), // ponytail: buffer di memori; streaming multipart kalau file >1gb
  withConn(async (s3, req, res) => {
    await s3.send(new PutObjectCommand({
      Bucket: req.params.bucket,
      Key: req.query.key,
      Body: req.body,
    }));
    res.json({ ok: true });
  }));

app.delete("/api/connections/:name/buckets/:bucket/objects", withConn(async (s3, req, res) => {
  await s3.send(new DeleteObjectCommand({ Bucket: req.params.bucket, Key: req.query.key }));
  res.json({ ok: true });
}));

app.post("/api/connections/:name/buckets/:bucket/delete-objects", withConn(async (s3, req, res) => {
  const keys = req.body.keys;
  if (!Array.isArray(keys) || !keys.length)
    return res.status(400).json({ error: "keys wajib diisi" });
  const errors = [];
  // ponytail: DeleteObjects max 1000 keys per call, chunk it
  for (let i = 0; i < keys.length; i += 1000) {
    const out = await s3.send(new DeleteObjectsCommand({
      Bucket: req.params.bucket,
      Delete: { Objects: keys.slice(i, i + 1000).map((Key) => ({ Key })) },
    }));
    errors.push(...(out.Errors || []));
  }
  if (errors.length)
    console.error("bulk delete errors:", JSON.stringify(errors, null, 2));
  res.json({ ok: true, deleted: keys.length - errors.length, errors });
}));

app.get("/", (req, res) => res.sendFile(new URL("./index.html", import.meta.url).pathname));

const PORT = process.env.PORT || 8787;
app.listen(PORT, () => console.log(`http://localhost:${PORT}`));
