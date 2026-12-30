import { LegalPage } from '@/components/legal/legal-page';
import { howWeVerify } from '@/content/legal/how-we-verify';

export default function HowWeVerifyScreen() {
  return <LegalPage document={howWeVerify} path="/how-we-verify" />;
}
