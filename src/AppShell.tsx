import { Provider } from 'react-redux';
import { store } from './store';
import { NotificationProvider } from './components/ui';
import Layout from './Layout';

/**
 * The signed-in part of the app. The data store (Redux, RTK Query) and the
 * notifications are only used here, so the public pages (home, sign-in,
 * sign-up) load without them.
 */
export default function AppShell() {
  return (
    <Provider store={store}>
      <NotificationProvider>
        <Layout />
      </NotificationProvider>
    </Provider>
  );
}
