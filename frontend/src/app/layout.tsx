import '@mantine/core/styles.css';
import '@fontsource-variable/inter';
import './globals.css';

import { ColorSchemeScript, MantineProvider, createTheme, mantineHtmlProps } from '@mantine/core';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Кабинет покупателя | Plazma Online',
  description: 'Статус заявки, предложение поставщика и счёт',
};

const theme = createTheme({
  fontFamily: 'Inter Variable, Arial, sans-serif',
  primaryColor: 'teal',
  defaultRadius: 'md',
});

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru" {...mantineHtmlProps}>
      <head>
        <ColorSchemeScript defaultColorScheme="light" />
      </head>
      <body>
        <MantineProvider theme={theme} defaultColorScheme="light">
          {children}
        </MantineProvider>
      </body>
    </html>
  );
}
