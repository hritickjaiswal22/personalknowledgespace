Together, @supabase/supabase-js and @supabase/ssr connect your web application to a Supabase backend while securely managing user authentication across both client and server environments.
They divide the workload between interacting with Supabase's core services and handling browser/server cookies for frameworks like Next.js.

1. @supabase/supabase-js (The Core SDK)

This is the primary JavaScript/TypeScript client library used to communicate with your Supabase project's APIs. It gives you methods to:
• Query your database: Run select, insert, update, and delete operations on your PostgreSQL tables.
• Manage authentication: Sign users up, log them in (via email/password, OAuth, magic links), and sign them out.
• Interact with Storage: Upload, download, and manage files in Supabase Storage buckets.
• Subscribe to Realtime: Listen to live database changes over WebSockets.
• Invoke Edge Functions: Call serverless functions hosted on Supabase.

2. @supabase/ssr (Server-Side Rendering Auth Helper)

By default, @supabase/supabase-js stores user session tokens in the browser's localStorage. However, server-side code (like Next.js Server Components, Route Handlers, and Middleware) cannot read localStorage.
@supabase/ssr solves this by configuring the Supabase client to store and read authentication sessions using HTTP cookies instead. Specifically, it provides:
• createBrowserClient: Initializes a Supabase client for client-side components that automatically syncs session tokens to cookies.
• createServerClient: Initializes a Supabase client for server-side environments, letting you read and write cookies from incoming requests and outgoing responses so your server always knows which user is logged in.
• Token refreshing: Helps refresh expired access tokens inside server middleware before a page renders.

How They Work Together

You install both because @supabase/ssr is a lightweight wrapper around @supabase/supabase-js. You use @supabase/ssr to instantiate the client with the right cookie-handling logic for your environment, and that returned instance gives you full access to all the database, auth, and storage methods from @supabase/supabase-js.
