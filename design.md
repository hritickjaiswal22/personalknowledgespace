# Requirements

The product scope simple:

1. A user can create multiple Knowledge Spaces.
2. Each space can contain multiple documents.
3. A user can chat with all documents inside a particular space.
4. A user can select specific documents to chat about within a knowledge base.
5. The assistant provides answers with references to the original documents or selected documents.
6. If the answer isn't available in the selected documents, the assistant clearly says so.
7. Conversations are not ephemeral they are persisted within a knowledge base and can be continued upon.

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
    type (ENUM - will have to decide what docs types to support pdfs, docs, etc)
    size (in bytes)
    locationPath (I am assuming that the original document will be stored somewhere else)
    createdAt
    updatedAt

    (filename,spaceId) unique so that multiple same name files cannot be created inside one space
}

sessions {
    id (unique, UUID)
    name
    description (null-able)
    spaceId
    createdAt
    updatedAt
}

messages {
    id (auto-increment)
    sessionId
    role (ENUM - user, assistant)
    content
    createdAt
    updatedAt

    (id,sessionId) is unique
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
