import webpush from 'web-push';
import { Player } from './types';

webpush.setVapidDetails(
  'mailto:' + process.env.VAPID_EMAIL!,
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!
);

export async function notifyPlayer(player: Player, title: string, body: string) {
  if (!player.push_subscription) return;
  try {
    await webpush.sendNotification(
      player.push_subscription as webpush.PushSubscription,
      JSON.stringify({ title, body, icon: '/icon-192.png' })
    );
  } catch (err) {
    // Subscription may be expired - ignore
    console.warn('Push failed for', player.name, err);
  }
}

export async function notifyTurn(player: Player, gameName: string) {
  await notifyPlayer(player, "It's your turn! 🃏", `${gameName}: Time to play, ${player.name}!`);
}
