# Requirements

The product scope simple:

1. A user can create multiple Knowledge Spaces.
2. Each space can contain multiple documents.
3. A user can chat with all documents inside a particular space.
4. A user can select specific documents to chat about within a knowledge base.
5. The assistant provides answers with references to the original documents or selected documents.
6. If the answer isn't available in the selected documents, the assistant clearly says so.
7. Conversations are not ephemeral they are persisted within a knowledge base and can be continued upon.

![Requirements](assets/requirements.webp)

You don't need cross-space querying in your first version. Make it a future enhancement.

![Requirements](assets/requirements.png)

**The central product idea:** You're not building a PDF chatbot or a resume chatbot. You're building a general-purpose, personal document intelligence application. Resumes are just one example of the knowledge users can bring into it.

# Schema

```
users {
    id (unique, UUID)
    name
    email (unique)
    createdAt
    updatedAt
}

spaces {
    id (unique, UUID)
    name
    desciption
    userId
    createdAt
    updatedAt

    (name,userId) unique so that multiple same name space cannot be created
}

documents {
    id (unique, UUID)
    spaceId
    filename
    mimeType (mimeType is more flexible than maintaining an enum of document extensions.)
    sizeInBytes
    storageKey (storageKey identifies where the original file is stored.)
    status (ENUM:
        uploaded,
        processing,
        ready,
        failed
    ) (status tells you whether the document is ready for querying.)
    createdAt
    updatedAt

    (filename,spaceId) unique so that multiple same name files cannot be created inside one space
}

document_chunks {
    id (UUID, PK)
    documentId (FK)

    chunkIndex (Position of the chunk within the document)
    content (Actual extracted text)

    pageNumber (nullable) (Original document page, useful for citations)

    embedding (vector) (Numerical representation of the chunk)

    createdAt

    UNIQUE (documentId, chunkIndex)
}

conversations {
    id (unique, UUID)
    name
    description (null-able)
    spaceId
    createdAt
    updatedAt
}

messages {
    id (auto-increment)
    conversationId
    role (ENUM - user, assistant)
    content
    createdAt
    updatedAt

    (id,conversationId) is unique
}

message_sources {
    id (UUID, PK)

    messageId (FK)
    conversationId (FK)
    chunkId (FK)

    relevanceRank

    createdAt
}
```

###### All the mentioned fields are non nullable just haven't exclusively mentioned

# Project Structure

### Monorepo Folder Structure (Below is just a placeholder outline not required to follow exactly)

```text
rag-starter/
├── .env.example
├── docker-compose.yml          # Optional: local Postgres + pgvector
├── README.md
│
├── backend/
│   ├── requirements.txt
│   ├── Dockerfile              # Optional: helps container-based hosts
│   ├── app/
│   │   ├── main.py             # FastAPI app, CORS, lifespan, routers
│   │   ├── config.py           # Pydantic BaseSettings (.env loader)
│   │   ├── db/
│   │   │   ├── session.py      # Async SQLAlchemy engine & session
│   │   │   └── models.py       # Document, Chunk (Vector), ChatMessage tables
│   │   ├── rag/
│   │   │   ├── ingest.py       # File parsing & text chunking
│   │   │   ├── embeddings.py   # Embedding client (swappable provider)
│   │   │   ├── retriever.py    # Similarity search & top-k context builder
│   │   │   └── generator.py    # Prompting & streaming LLM answer generation
│   │   ├── api/
│   │   │   ├── routes_health.py
│   │   │   ├── routes_ingest.py
│   │   │   └── routes_chat.py
│   │   └── schemas/
│   │       └── rag.py          # Request/response Pydantic models
│   └── tests/
│
└── frontend/
    ├── package.json
    ├── next.config.ts          # or next.config.mjs
    ├── .env.local.example
    └── src/
        ├── app/
        │   ├── layout.tsx
        │   ├── page.tsx        # Main RAG chat + document upload UI
        │   └── api/            # Optional Next.js route handlers / proxy
        ├── components/
        │   ├── ChatPanel.tsx
        │   ├── SourceCitations.tsx
        │   └── UploadDropzone.tsx
        └── lib/
            └── api.ts          # Typed client calling FastAPI backend

```

### The Plain-English Gist

A **monorepo** is just **one Git folder that holds your frontend, backend, and shared setup together** instead of splitting them into separate repositories.

How to explain it to anyone:

- **Monorepo:** One big toolbox with separate compartments for your UI, your API, and your instructions.
- **Polyrepo:** Separate toolboxes for each part—one for the frontend, one for the backend—kept in different places.

For a solo project like your RAG app, a monorepo is mostly about **convenience and speed while building**: you change an API response shape and the frontend type in one commit, keep `.env.example` and `README.md` together, and only clone/open one project. It does **not** force you to deploy them as one single server—you can still deploy Next.js to Vercel and FastAPI to Render.

---

### Monorepo: Pros & Cons

**Pros**

- **One-commit changes:** Update a backend route and the frontend call together in one place.
- **Easier local setup:** One repo, one `README`, one shared set of env templates and Docker files.
- **Easy to see everything:** Search across frontend and backend together when debugging or refactoring.

**Cons**

- **Repo gets heavier over time:** As files, assets, or history grow, cloning and searching can slow down.
- **CI/build pipelines need care:** Without path filters or build tools, changing one folder can trigger unnecessary checks elsewhere.
- **Less repo-level lock-down:** Everyone with access to the repo sees everything inside it.

---

### Alternatives: Pros & Cons

#### 1. Polyrepo (Separate Git Repos per App/Service)

Put `rag-frontend` and `rag-backend` in two separate repositories.

- **Pros:** Each repo stays small and focused; independent CI/CD and permissions per repo.
- **Cons:** Changing an API and UI takes two repos/commits; keeping shared types, docs, and local setup in sync is extra work.

#### 2. Hybrid / Multi-Repo Grouping (Domain or Team Repos)

Group closely tied parts together (for example, `rag-core` with backend + worker) and split unrelated apps into separate repos.

- **Pros:** Balances shared code for tightly coupled pieces with isolation for independent apps.
- **Cons:** You have to decide boundaries upfront and maintain more than one repo.

---

### Quick Rule of Thumb

- **Pick a monorepo** when building a connected app solo or with a small team and you want fast iteration and one place to look.
- **Pick a polyrepo** when services have totally different lifecycles, strict access boundaries, or separate teams owning them independently.

[Monorepo vs. Polyrepo: Pros, Cons, and Best Practices](https://www.youtube.com/watch?v=S_SJF3LfCXA)

This video gives a straightforward visual breakdown of monorepo versus polyrepo trade-offs and when each makes sense.

# Auth Architecture

Here is how the auth will work end-to-end with your Next.js + FastAPI + Supabase stack.

### 🏗️ The Overall Architecture: Pass-Through Auth Token

The most robust and recommended pattern for your setup is the **"Pass-through Auth Token"** model. Supabase Auth manages the user's browser session, and your Python backend independently verifies the identity of each request. The flow looks like this:

![Auth Architecture](assets/auth_architecture.png)

This is not a workaround; it is the standard architecture for decoupling a frontend from a backend while maintaining strong security. You use the Next.js middleware to own the browser session, and FastAPI to own API authorization.

### 🧩 How Each Part of Your Stack Fits In

#### 1. Next.js: Session Management & Middleware

This is where the user's session lives. You will use the `@supabase/ssr` package, which provides the necessary tools for server-side authentication in the App Router.

- **Client Creation**: You create different Supabase clients for the browser (`createBrowserClient`) and for server-side contexts like Server Components and Route Handlers (`createServerClient`). This allows you to use Server Components effectively because you can check the user's auth state on the server.
- **Middleware (`middleware.ts`)**: This is **mandatory**. The primary job of the middleware is to refresh expired sessions. Server Components cannot write cookies, so the middleware is the only place where an expired access token can be refreshed automatically. Without it, user sessions would silently expire mid-session. It also handles protecting routes by redirecting unauthenticated users away from `/dashboard`-style pages.
- **HttpOnly Cookies**: Your instinct was right. The session tokens are stored in **HttpOnly cookies**, which protects them from XSS attacks. The Next.js server can read these cookies to validate the user and retrieve the access token when it needs to talk to your Python backend.

#### 2. Python (FastAPI): Independent JWT Verification

Your Python backend does not need to use the `supabase-py` library for authentication. It can operate as a completely independent verifier.

- **Forwarding the Token**: When a Next.js Server Component or Route Handler (your proxy) needs to call the FastAPI backend, it extracts the `access_token` from the user's session and includes it in the request headers as `Authorization: Bearer <access_token>`.
- **Verifying the JWT**: FastAPI uses a standard Python JWT library (like `PyJWT` or `python-jose`) to verify the token's signature. Supabase uses asymmetric signing keys, so your backend can verify the token against Supabase's public **JWKS (JSON Web Key Set) endpoint** (`https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json`). You must validate the signature, issuer (`iss`), audience (`aud`), and expiration (`exp`) claims to ensure the token is authentic and hasn't expired.
- **Using the User Identity**: Once verified, the token's payload contains the user's information, most importantly the `sub` (subject) claim, which is the user's unique ID. You can use this `user_id` in your endpoint logic.

### 🔐 The Real Power: Row Level Security (RLS)

This is where the Supabase choice pays off for a multi-tenant RAG app. Instead of manually writing checks in every FastAPI endpoint to ensure a user only accesses their own documents, you enforce security **at the database level**.

- **How RLS Works**: You define policies in SQL directly on your tables. A simple, powerful policy for your document chunks table would be: `auth.uid() = user_id`.
- **Automatic Enforcement**: When your FastAPI backend queries the database on behalf of a user, PostgreSQL automatically filters the rows based on the RLS policy. Even if a FastAPI endpoint had a bug and tried to fetch all rows, the database would only return the ones belonging to the authenticated user.
- **The `auth.uid()` Function**: Supabase makes the authenticated user's ID available inside RLS policies via the `auth.uid()` function. When your FastAPI backend connects to the database, the user's identity (verified from the JWT) is passed to Postgres, and this function resolves to their ID.

This means **security becomes a database-level invariant** rather than a set of business logic you must remember to implement in every Python function. For a RAG application where document chunks are inherently user-specific, this is a significant architectural advantage.

### 💎 Summary

The auth flow is clear and secure:

1.  **Next.js** uses Supabase SSR to manage the user session in HttpOnly cookies, with middleware handling token refresh and route protection.
2.  When calling your **FastAPI backend**, Next.js forwards the user's access token.
3.  **FastAPI** independently verifies the JWT against Supabase's public keys, ensuring the request is authentic.
4.  **Supabase's Row Level Security** automatically enforces that the user can only access their own data, providing a powerful and scalable security model for your RAG application.

# Ingestion Flow

From a frontend/full-stack perspective, blob storage (like S3) is just a dumb file store—it cannot split text or create embeddings on its own. Your backend (or a background worker) has to **download the file, extract raw text from the file format, split that text into chunks, generate embeddings, and save them to a vector database**.

Here is the end-to-end flow starting right after the pre-signed URL upload finishes.

---

## Step-by-Step Pipeline After S3 Upload

1. **Trigger the ingestion job:** Once the frontend finishes uploading to S3, notify your backend (via an API call after upload completes, or via an S3 event notification pushing a message to a queue like SQS). Doing this asynchronously in a background worker avoids HTTP timeouts on 100–200 page files.
2. **Fetch and parse raw text:** Your worker downloads the file from S3 and extracts text. Plain `.txt` or `.md` files are straightforward; a 100–200 page `.pdf` or `.docx` needs a parser/extractor first because PDFs store layout and positioning rather than clean paragraphs.
3. **Chunk the text (simple baseline):** Split the extracted text into chunks.
4. **Embed and upsert to a vector DB:** Send each chunk's text to an embedding model API to get a vector (array of floats), then store the vector along with metadata (such as `documentId`, `chunkIndex`, and `pageNumber` if available) in your vector database.
5. **Query at runtime (RAG):** When a user asks a question, embed the user's query, run a similarity search in the vector DB to fetch the top matching chunks, and pass those chunks into the LLM prompt as context.

---

## Simple Mental Model for a Full-Stack Engineer

```text
[Frontend] --(1. upload via pre-signed URL)--> [S3 Blob Store]
     |                                                |
     +--(2. notify / trigger job)-----> [Backend Worker]
                                            |
                          (3. download & extract text)
                                            |
                          (4. split into fixed chunks)
                                            |
                          (5. call Embedding API)
                                            |
                                            v
                                     [Vector DB] <---(6. top-k search)-- [RAG Query API]

```

---

## Two Practical Gotchas on 100–200 Page Files

- **Keep ingestion async:** Processing 200 pages (parsing + embedding dozens or hundreds of chunks) can take seconds to tens of seconds. Return a job/document status (`processing` -> `ready`) to the frontend and poll or push status updates.
- **Attach metadata early:** Even with the simplest chunking method, saving `doc_id` and `chunk_index` alongside each vector makes debugging, citations, and deleting/re-ingesting a document much easier later.

# References

- Project Structure - https://gemini.google.com/app/0fe9861df79a396b?hl=en-IN
- Auth Strcuture - https://chat.deepseek.com/a/chat/s/a2b93207-dbcc-4cd3-8f28-56f1349853e3
- Original Project Idea - https://chatgpt.com/c/6b0d8acb-04b0-83ec-a51a-f24921c83057
- Project Requirements and understandings - https://chatgpt.com/c/6b10af5d-8434-83ee-8360-6508eb1f8c9c
- Schema Design and app design - https://chatgpt.com/c/6b10bf3c-bf28-83ee-bb28-92eb94ffe18f
- Chunking flow - https://chat.deepseek.com/a/chat/s/f954116a-b72a-4b6b-89c6-182da2946209 , https://gemini.google.com/app/5bf997008d4fb42a?hl=en-IN
