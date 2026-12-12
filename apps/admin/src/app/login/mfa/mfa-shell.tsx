import { BrandMark } from "@/components/layout/brand-mark";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { copy } from "@/config/admin";

import { signOut } from "../actions";

// Same frame as the sign-in page, plus a sign-out (this browser only) and the lost-phone note.
export function MfaShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <BrandMark className="mb-2 size-10" />
          <CardTitle className="text-xl">{title}</CardTitle>
          <CardDescription>{subtitle}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {children}
          <div className="flex flex-col gap-2 border-t pt-4">
            <p className="text-xs text-muted-foreground">{copy.login.mfa.lostPhone}</p>
            <form action={signOut}>
              <Button type="submit" variant="ghost" size="sm" className="px-0">
                {copy.login.mfa.signOut}
              </Button>
            </form>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
