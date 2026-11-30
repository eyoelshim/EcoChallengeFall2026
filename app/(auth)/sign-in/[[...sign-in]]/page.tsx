import { SignIn } from "@clerk/nextjs";

// Default export required by Next.js App Router route convention (exempt from
// the named-exports-only rule in code_guidelines.md; named exports fail build).
export default function SignInPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5f5f3] px-4 py-8">
      <SignIn />
    </div>
  );
}
