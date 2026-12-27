import Link from "next/link";
import { StatusScreen, primaryAction, secondaryAction } from "@/components/StatusScreen";

export default function NotFound() {
  return (
    <StatusScreen
      code="404"
      title="This page is not here"
      actions={
        <>
          <Link href="/" className={primaryAction}>
            Back to the start
          </Link>
          <Link href="/demo" className={secondaryAction}>
            Try the live demo
          </Link>
        </>
      }
    >
      <p>The address may be mistyped, or the page may have moved.</p>
    </StatusScreen>
  );
}
