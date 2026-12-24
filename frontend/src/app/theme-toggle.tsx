'use client';

import { ActionIcon, useComputedColorScheme, useMantineColorScheme } from '@mantine/core';
import { useMounted } from '@mantine/hooks';
import { IconMoon, IconSun } from '@tabler/icons-react';

export function ThemeToggle() {
  const { toggleColorScheme } = useMantineColorScheme();
  const mounted = useMounted();
  const dark = useComputedColorScheme('light') === 'dark';

  return (
    <ActionIcon
      variant="default"
      size={36}
      className="theme-toggle"
      aria-label="Тёмная тема"
      aria-pressed={mounted && dark}
      title={mounted && dark ? 'Включить светлую тему' : 'Включить тёмную тему'}
      onClick={toggleColorScheme}
    >
      <IconMoon className="theme-moon" size={19} aria-hidden />
      <IconSun className="theme-sun" size={19} aria-hidden />
    </ActionIcon>
  );
}
