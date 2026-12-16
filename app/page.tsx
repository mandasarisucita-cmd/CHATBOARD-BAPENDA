import { ChatInterface } from '@/components/chat/ChatInterface';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const deployPublicOnly = process.env.DEPLOY_PUBLIC_ONLY === 'true';
  return <ChatInterface deployPublicOnly={deployPublicOnly} />;
}
