# Data Upload

### What is the difference between TUS resumable-upload protocol + signed tokens vs. S3 multipart uploads?

Both achieve large-file uploads by splitting the file into chunks, but they solve different problems and work in fundamentally different ways.

| Feature                     | **TUS Resumable Uploads**                                                                                             | **S3 Multipart Uploads**                                                                               |
| :-------------------------- | :-------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------- |
| **Primary Goal**            | **Resumability** and reliability for client-side uploads                                                              | **Maximum speed/throughput** via parallel part uploads                                                 |
| **Chunk Upload Mechanism**  | Sequential `PATCH` requests to a **single, persistent upload URL**                                                    | Parallel `PUT` requests, each to a **different, per-part pre-signed URL**                              |
| **Pre-signed URL Strategy** | A **single signed token** is generated for the entire file upload session                                             | **Multiple pre-signed URLs** are generated, one for each part of the file                              |
| **Pause/Resume**            | **Native and robust.** The TUS client tracks the byte offset, and the server can tell the client where to resume from | **Possible but manual.** You must track which parts succeeded (ETags) and re-upload only failed parts. |
| **Best For**                | **Client-side uploads** (browser/mobile) where network reliability is a concern and resumability is a key requirement | **Server-side uploads** or cases where you want to maximize speed by uploading many parts in parallel  |

**In short:** TUS is designed for the browser, prioritizing the ability to pause and resume. S3 multipart is designed for speed, prioritizing parallel uploads, which is why Supabase recommends it for server-side transfers.

### How does multipart chunking work if it relies on multiple pre-signed URLs?

Your intuition is spot on for S3 multipart, but **TUS works differently**.

- **S3 Multipart (your intuition was correct):** The server must call `CreateMultipartUpload` to get an `UploadId`, then generate a **separate pre-signed URL for each part** (each with its own `PartNumber`), and finally call `CompleteMultipartUpload` with the ETags of all parts.
- **TUS Resumable Upload:** `createSignedUploadUrl()` returns a **single token** and a **single upload URL**. The TUS client then makes **multiple sequential `PATCH` requests** to that **same URL**, each carrying a different chunk of the file. The server keeps track of the byte offset for that specific upload session. You only need to generate one signed token for the entire file upload.

So, for TUS, you do **not** need to generate multiple pre-signed URLs. One is sufficient for the whole resumable session.

# References

- https://chat.deepseek.com/a/chat/s/3fa5e06f-5854-4507-8bdc-7e581b4563b9
