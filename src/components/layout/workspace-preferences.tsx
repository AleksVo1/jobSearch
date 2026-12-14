"use client";

import Link from "next/link";
import { UserRoundIcon, XIcon } from "lucide-react";
import { useLanguage, type AppLanguage } from "@/components/providers/language-provider";
import { setWorkspaceTheme, useWorkspaceTheme } from "@/components/providers/workspace-theme";
import { signOutAction } from "@/app/auth/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export function WorkspacePreferencesFields() {
  const { language, setLanguage } = useLanguage();
  const theme = useWorkspaceTheme();
  const uk = language === "uk";
  return <div className="grid min-w-0 gap-3" data-native-i18n>
    <label className="grid min-w-0 gap-1"><span>{uk ? "Мова" : "Language"}</span>
      <NativeSelect value={language} onChange={event => setLanguage(event.target.value as AppLanguage)}>
        <option value="uk">Українська</option><option value="en">English</option>
      </NativeSelect></label>
    <label className="grid min-w-0 gap-1"><span>{uk ? "Тема" : "Theme"}</span>
      <NativeSelect value={theme} onChange={event => setWorkspaceTheme(event.target.value)}>
        <option value="system">{uk ? "Як у системі" : "System default"}</option>
        <option value="light">{uk ? "Світла" : "Light"}</option>
        <option value="dark">{uk ? "Темна" : "Dark"}</option>
      </NativeSelect></label>
  </div>;
}

export function MobileWorkspaceAccount({ userEmail, authEnabled }: { userEmail: string | null; authEnabled: boolean }) {
  const { language, t } = useLanguage();
  const uk = language === "uk";
  const signedIn = authEnabled && Boolean(userEmail);
  const label = uk ? "Обліковий запис і налаштування" : "Account and preferences";
  return <Sheet>
    <SheetTrigger aria-label={label} render={<Button variant="outline" size="icon" className="size-11 shrink-0 md:hidden" />}>
      <UserRoundIcon aria-hidden="true" />
    </SheetTrigger>
    <SheetContent side="left" showCloseButton={false} className="w-[min(24rem,calc(100vw-16px))] overflow-y-auto p-4" data-native-i18n>
      <div className="flex items-center justify-between gap-2">
        <SheetTitle className="min-w-0 wrap-anywhere">{label}</SheetTitle>
        <SheetClose aria-label={uk ? "Закрити" : "Close"} render={<Button variant="outline" size="icon" className="size-11 shrink-0" />}>
          <XIcon aria-hidden="true" />
        </SheetClose>
      </div>
      <div className="grid gap-2">
        <SheetClose render={<Link href={signedIn ? "/account" : "/auth"} className={buttonVariants({ variant: "outline", className: "min-h-11 whitespace-normal" })} />}>
          {signedIn ? t("nav.openProfile") : t("nav.signIn")}
        </SheetClose>
        {signedIn ? <form action={signOutAction}><Button className="min-h-11 w-full" variant="outline" type="submit">{t("nav.signOut")}</Button></form> : null}
      </div>
      <WorkspacePreferencesFields />
    </SheetContent>
  </Sheet>;
}
