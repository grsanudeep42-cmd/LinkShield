declare module '@capacitor/app' {
  export interface URLOpenListenerEvent {
    url: string;
  }
  export const App: {
    getLaunchUrl(): Promise<{ url?: string } | null>;
    addListener(
      eventName: 'appUrlOpen' | 'backButton',
      listenerFunc: (event: URLOpenListenerEvent | { canGoBack?: boolean }) => void
    ): Promise<{ remove: () => void }>;
    exitApp(): Promise<void>;
  };
}
