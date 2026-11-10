"use client";

import Pusher from "pusher-js";

let client = null;
// channelName -> { count, channel, handlers: Map<event, Set<handler>> }
const registry = new Map();

export function getPusherClient() {
  if (!client) {
    client = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER,
      authEndpoint: "/api/pusher/auth",
    });
  }
  return client;
}

// Subscribe to a private channel event. Refcounted so multiple components can
// listen on the same channel; the underlying subscription is only torn down
// when the last subscriber unsubscribes. Returns an unsubscribe function.
export function subscribeChannel(channelName, event, handler) {
  const pusher = getPusherClient();

  let entry = registry.get(channelName);
  if (!entry) {
    entry = { count: 0, channel: pusher.subscribe(channelName), handlers: new Map() };
    registry.set(channelName, entry);
  }
  entry.count += 1;

  let handlers = entry.handlers.get(event);
  if (!handlers) {
    handlers = new Set();
    entry.handlers.set(event, handlers);
  }
  handlers.add(handler);
  entry.channel.bind(event, handler);

  let unsubscribed = false;
  return () => {
    if (unsubscribed) return;
    unsubscribed = true;
    entry.channel.unbind(event, handler);
    handlers.delete(handler);
    if (handlers.size === 0) entry.handlers.delete(event);
    entry.count -= 1;
    if (entry.count <= 0) {
      pusher.unsubscribe(channelName);
      registry.delete(channelName);
    }
  };
}

// Subscribe to a presence channel. Calls onPresence(members) whenever the
// member list changes. Returns an unsubscribe function.
// members: [{ id, name, email, avatar }]
export function subscribePresence(channelName, onPresence) {
  const pusher = getPusherClient();
  const channel = pusher.subscribe(channelName);

  const emit = () => {
    const members = [];
    const membersObj = channel.members;
    if (membersObj && membersObj.each) {
      membersObj.each((member) => {
        const info = member.info || {};
        members.push({
          id: member.id,
          name: info.name || info.email || "Unknown",
          email: info.email || "",
          avatar: info.avatar || null,
        });
      });
    }
    onPresence(members);
  };

  channel.bind("pusher:subscription_succeeded", emit);
  channel.bind("pusher:member_added", emit);
  channel.bind("pusher:member_removed", emit);

  return () => {
    channel.unbind("pusher:subscription_succeeded", emit);
    channel.unbind("pusher:member_added", emit);
    channel.unbind("pusher:member_removed", emit);
    pusher.unsubscribe(channelName);
  };
}
