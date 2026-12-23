import { Linking } from 'react-native';

import { ListenScreen } from '@/features/listen/ListenScreen';
import { useListenSession } from '@/features/listen/useListenSession';

export default function ListenRoute() {
  const { snapshot, language, setLanguage, session } = useListenSession();
  return (
    <ListenScreen
      snapshot={snapshot}
      language={language}
      onLanguageChange={setLanguage}
      onStart={() => void session.start()}
      onPause={() => void session.pause()}
      onResume={() => void session.resume()}
      onEnd={() => void session.end()}
      onNewSession={() => session.reset()}
      onOpenSettings={() => void Linking.openSettings()}
    />
  );
}
