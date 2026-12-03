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
