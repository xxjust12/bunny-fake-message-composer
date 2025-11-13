import { storage } from "@vendetta/plugin";
import { React, ReactNative, constants } from "@vendetta/metro/common";
import { after } from "@vendetta/patcher";
import { findByProps, findByStoreName } from "@vendetta/metro";
import { getAssetIDByName } from "@vendetta/ui/assets";
import { showToast } from "@vendetta/ui/toasts";
import { semanticColors } from "@vendetta/ui";

const { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet } = ReactNative;
const { useState } = React;

// Storage for fake messages
interface FakeMessage {
  id: string;
  channelId: string;
  authorId: string;
  content: string;
  timestamp: string;
}

storage.fakeMessages ??= {} as { [channelId: string]: FakeMessage[] };

const patches = [];
let MessageStore;
let ChannelStore;

// Generate a fake snowflake ID
function generateFakeId(): string {
  const timestamp = Date.now() - 1420070400000;
  return (BigInt(timestamp) << 22n).toString();
}

export default {
  onLoad: () => {
    try {
      MessageStore = findByStoreName("MessageStore");
      ChannelStore = findByStoreName("ChannelStore");

      // Patch the message store to include our fake messages
      const unpatchMessages = after("getMessages", MessageStore, (args, res) => {
        const channelId = args[0];
        const fakeMessages = storage.fakeMessages[channelId];

        if (fakeMessages && fakeMessages.length > 0 && res) {
          // Add fake messages to the channel
          fakeMessages.forEach((fakeMsg) => {
            if (!res._array.find((m) => m.id === fakeMsg.id)) {
              res._array.push({
                id: fakeMsg.id,
                channel_id: fakeMsg.channelId,
                author: {
                  id: fakeMsg.authorId,
                  username: "Unknown User",
                  discriminator: "0000",
                  avatar: null,
                  bot: false,
                },
                content: fakeMsg.content,
                timestamp: fakeMsg.timestamp,
                edited_timestamp: null,
                tts: false,
                mention_everyone: false,
                mentions: [],
                mention_roles: [],
                attachments: [],
                embeds: [],
                reactions: [],
                pinned: false,
                type: 0,
              });
            }
          });

          // Sort messages by timestamp
          res._array.sort((a, b) => {
            const timeA = new Date(a.timestamp).getTime();
            const timeB = new Date(b.timestamp).getTime();
            return timeA - timeB;
          });
        }

        return res;
      });

      patches.push(unpatchMessages);

      showToast("FakeMessageComposer loaded!", getAssetIDByName("Check"));
    } catch (error) {
      showToast("Error loading FakeMessageComposer: " + error.message, getAssetIDByName("Small"));
    }
  },

  onUnload: () => {
    for (const unpatch of patches) {
      unpatch?.();
    }
    showToast("FakeMessageComposer unloaded", getAssetIDByName("Check"));
  },

  settings: () => {
    const [channelId, setChannelId] = useState("");
    const [userId, setUserId] = useState("");
    const [messageContent, setMessageContent] = useState("");

    const styles = StyleSheet.create({
      container: {
        padding: 16,
        backgroundColor: semanticColors.BACKGROUND_PRIMARY,
      },
      label: {
        color: semanticColors.TEXT_NORMAL,
        fontSize: 14,
        fontWeight: "600",
        marginBottom: 8,
        marginTop: 16,
      },
      input: {
        backgroundColor: semanticColors.BACKGROUND_SECONDARY,
        color: semanticColors.TEXT_NORMAL,
        borderRadius: 8,
        padding: 12,
        fontSize: 16,
        minHeight: 48,
      },
      messageInput: {
        backgroundColor: semanticColors.BACKGROUND_SECONDARY,
        color: semanticColors.TEXT_NORMAL,
        borderRadius: 8,
        padding: 12,
        fontSize: 16,
        minHeight: 100,
        textAlignVertical: "top",
      },
      button: {
        backgroundColor: "#5865F2",
        borderRadius: 8,
        padding: 16,
        alignItems: "center",
        marginTop: 24,
      },
      buttonText: {
        color: "#FFFFFF",
        fontSize: 16,
        fontWeight: "600",
      },
      infoText: {
        color: semanticColors.TEXT_MUTED,
        fontSize: 12,
        marginTop: 24,
        textAlign: "center",
      },
      clearButton: {
        backgroundColor: semanticColors.BACKGROUND_SECONDARY,
        borderRadius: 8,
        padding: 12,
        alignItems: "center",
        marginTop: 12,
      },
      clearButtonText: {
        color: semanticColors.TEXT_DANGER,
        fontSize: 14,
        fontWeight: "600",
      },
      countText: {
        color: semanticColors.TEXT_NORMAL,
        fontSize: 14,
        marginTop: 12,
        textAlign: "center",
      },
    });

    const sendFakeMessage = () => {
      if (!channelId.trim()) {
        showToast("Please enter a channel ID", getAssetIDByName("Small"));
        return;
      }

      if (!userId.trim()) {
        showToast("Please enter a user ID", getAssetIDByName("Small"));
        return;
      }

      if (!messageContent.trim()) {
        showToast("Please enter message content", getAssetIDByName("Small"));
        return;
      }

      const fakeMessage: FakeMessage = {
        id: generateFakeId(),
        channelId: channelId.trim(),
        authorId: userId.trim(),
        content: messageContent.trim(),
        timestamp: new Date().toISOString(),
      };

      if (!storage.fakeMessages[channelId.trim()]) {
        storage.fakeMessages[channelId.trim()] = [];
      }

      storage.fakeMessages[channelId.trim()].push(fakeMessage);

      showToast("Fake message sent!", getAssetIDByName("Check"));

      // Clear inputs
      setMessageContent("");

      // Try to refresh the channel view
      try {
        const NavigationStack = findByProps("pushLazy");
        if (NavigationStack?.pop) {
          NavigationStack.pop();
        }
      } catch (e) {
        // Silently fail
      }
    };

    const clearAllMessages = () => {
      storage.fakeMessages = {};
      showToast("All fake messages cleared", getAssetIDByName("Check"));
    };

    const totalMessages = Object.values(storage.fakeMessages).reduce(
      (sum, msgs: FakeMessage[]) => sum + msgs.length,
      0
    );

    return (
      <ScrollView style={styles.container}>
        <Text style={styles.label}>Target Channel ID</Text>
        <TextInput
          style={styles.input}
          placeholder="1437225167700103178"
          placeholderTextColor={semanticColors.TEXT_MUTED}
          value={channelId}
          onChangeText={setChannelId}
          keyboardType="numeric"
        />

        <Text style={styles.label}>Target User ID</Text>
        <TextInput
          style={styles.input}
          placeholder="901089713253937213"
          placeholderTextColor={semanticColors.TEXT_MUTED}
          value={userId}
          onChangeText={setUserId}
          keyboardType="numeric"
        />

        <Text style={styles.label}>Message Content</Text>
        <TextInput
          style={styles.messageInput}
          placeholder="This is a test"
          placeholderTextColor={semanticColors.TEXT_MUTED}
          value={messageContent}
          onChangeText={setMessageContent}
          multiline
        />

        <TouchableOpacity style={styles.button} onPress={sendFakeMessage}>
          <Text style={styles.buttonText}>Send fake message</Text>
        </TouchableOpacity>

        <Text style={styles.infoText}>
          Fake messages never leave your device and will reappear after restarts.
        </Text>

        {totalMessages > 0 && (
          <>
            <Text style={styles.countText}>
              Total fake messages: {totalMessages}
            </Text>
            <TouchableOpacity style={styles.clearButton} onPress={clearAllMessages}>
              <Text style={styles.clearButtonText}>Clear All Fake Messages</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    );
  },
};

