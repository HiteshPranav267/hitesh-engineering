import { redirect } from "next/navigation";

// The old address of what is now /github/, kept so earlier links still work.
export default function RtlDesignDocsPage() {
    redirect("/github/");
}
