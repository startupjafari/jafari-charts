import * as Dialog from '@radix-ui/react-dialog';
import { Menu, X } from 'lucide-react';
import { useT } from '../i18n';
import { Button } from '../ui/button';
import { LanguageSelect, ThemeSelect } from './controls';
import { Sidebar } from './Sidebar';

/** Phones and tablets: the menu button opens the sidebar as a drawer (Radix Dialog). */
function MobileNav({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="md"
          icon
          className="-ml-1 shrink-0 lg:hidden"
          aria-label={open ? t.a11y.closeNavigation : t.a11y.openNavigation}
        >
          <Menu aria-hidden />
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="drawer-overlay fixed inset-0 z-[100] bg-overlay/40 backdrop-blur-[2px] lg:hidden" />
        <Dialog.Content
          className="drawer-panel fixed inset-y-0 left-0 z-[100] flex w-[min(20rem,88vw)] flex-col border-r border-sidebar-border bg-sidebar shadow-xl outline-none lg:hidden"
          aria-describedby={undefined}
        >
          <Dialog.Title className="sr-only">{t.a11y.docsNav}</Dialog.Title>
          <Sidebar
            onNavigate={() => onOpenChange(false)}
            headerAction={
              <Dialog.Close asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  icon
                  aria-label={t.a11y.closeNavigation}
                >
                  <X aria-hidden />
                </Button>
              </Dialog.Close>
            }
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * The site header, the same on every page and always 4rem high (StudentHub's PageHeader
 * strip): on phones the menu button; the page title with its context line (filled in by
 * the page's `PageHeader`); then the site language and colour theme, always at the right
 * end. The page's own controls live in the page, under its lead. Sticky, so the language
 * and theme stay within reach.
 */
export function SiteHeader({
  menuOpen,
  onMenuOpenChange,
  titleRef,
}: {
  menuOpen: boolean;
  onMenuOpenChange: (open: boolean) => void;
  titleRef: (el: HTMLDivElement | null) => void;
}) {
  const t = useT();
  return (
    <header className="sticky top-0 z-40 border-b border-sidebar-border bg-sidebar">
      {/* Full width: the title starts at the sidebar's edge, language and theme end at the screen's. */}
      <div className="flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-4 md:gap-4 md:px-6">
        <MobileNav open={menuOpen} onOpenChange={onMenuOpenChange} />
        <div ref={titleRef} className="flex min-w-0 flex-1 items-center" />
        <div role="group" aria-label={t.a11y.settings} className="flex shrink-0 items-center gap-2">
          <LanguageSelect size="md" compact className="w-auto" />
          <ThemeSelect size="md" compact className="w-auto" />
        </div>
      </div>
    </header>
  );
}
