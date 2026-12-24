import { useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { WalletScreen } from '../../components/wallet-ui';
import { ExchangeReview, MoneyComplete, MoneyForm, MoneyReview } from '../../components/money-flows';
import { MoneyMethods, LinkBankScreen, SavedBanksScreen } from '../../components/payment-methods';
import { ActivitySearchScreen, CurrenciesScreen, HelpScreen, NotificationsScreen, PersonalDetailsScreen, SecurityScreen } from '../../components/account-flows';
import { LiveRatesScreen } from '../../components/live-rates';
import { ReceiptScreen } from '../../components/receipt';

export default function FlowScreen() {
  const { screen } = useLocalSearchParams<{ screen: string }>();
  switch (screen) {
    case 'exchange-review': return <ExchangeReview />;
    case 'exchange-complete': return <MoneyComplete mode="exchange" />;
    case 'cash-in': return <MoneyMethods mode="cash" />;
    case 'transfer': return <MoneyMethods mode="transfer" />;
    case 'saved-banks': return <SavedBanksScreen />;
    case 'link-bank': return <LinkBankScreen />;
    case 'add-money': return <MoneyForm mode="add" />;
    case 'review-top-up': return <MoneyReview mode="add" />;
    case 'top-up-complete': return <MoneyComplete mode="add" />;
    case 'send-money': return <MoneyForm mode="send" />;
    case 'review-transfer': return <MoneyReview mode="send" />;
    case 'transfer-complete': return <MoneyComplete mode="send" />;
    case 'currencies': return <CurrenciesScreen />;
    case 'live-rates': return <LiveRatesScreen />;
    case 'receipt': return <ReceiptScreen />;
    case 'personal-details': return <PersonalDetailsScreen />;
    case 'notifications': return <NotificationsScreen />;
    case 'security': return <SecurityScreen />;
    case 'help': return <HelpScreen />;
    case 'activity-search': return <ActivitySearchScreen />;
    default: return <WalletScreen><Text>Screen not found</Text></WalletScreen>;
  }
}
