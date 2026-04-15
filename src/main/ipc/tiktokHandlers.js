const { ipcMain, BrowserWindow } = require('electron');

let tiktokConnection = null;
let isConnected = false;

function registerTiktokHandlers() {
  ipcMain.handle('tiktok:connect', async (_e, username) => {
    try {
      // Dynamic import for tiktok-live-connector
      const { WebcastPushConnection } = require('tiktok-live-connector');

      // Disconnect existing connection
      if (tiktokConnection) {
        tiktokConnection.disconnect();
        tiktokConnection = null;
      }

      tiktokConnection = new WebcastPushConnection(username, {
        processInitialData: false,
        enableExtendedGiftInfo: true,
      });

      const state = await tiktokConnection.connect();
      isConnected = true;

      // Get the focused window to send events to
      const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];

      if (win) {
        win.webContents.send('tiktok:status-change', {
          connected: true,
          roomId: state.roomId,
          username,
        });
      }

      // Register event listeners
      tiktokConnection.on('gift', (data) => {
        if (win && !win.isDestroyed()) {
          win.webContents.send('tiktok:event', {
            type: 'gift',
            username: data.uniqueId,
            nickname: data.nickname,
            profilePictureUrl: data.profilePictureUrl,
            giftName: data.giftName,
            giftId: data.giftId,
            repeatCount: data.repeatCount,
            diamondCount: data.diamondCount,
            repeatEnd: data.repeatEnd,
            groupId: data.groupId,
            msgId: data.msgId,
          });
        }
      });

      tiktokConnection.on('follow', (data) => {
        if (win && !win.isDestroyed()) {
          win.webContents.send('tiktok:event', {
            type: 'follow',
            username: data.uniqueId,
            nickname: data.nickname,
            profilePictureUrl: data.profilePictureUrl,
          });
        }
      });

      tiktokConnection.on('share', (data) => {
        if (win && !win.isDestroyed()) {
          win.webContents.send('tiktok:event', {
            type: 'share',
            username: data.uniqueId,
            nickname: data.nickname,
            profilePictureUrl: data.profilePictureUrl,
          });
        }
      });

      tiktokConnection.on('chat', (data) => {
        if (win && !win.isDestroyed()) {
          win.webContents.send('tiktok:event', {
            type: 'chat',
            username: data.uniqueId,
            nickname: data.nickname,
            profilePictureUrl: data.profilePictureUrl,
            comment: data.comment,
          });
        }
      });

      tiktokConnection.on('member', (data) => {
        if (win && !win.isDestroyed()) {
          win.webContents.send('tiktok:event', {
            type: 'member',
            username: data.uniqueId,
            nickname: data.nickname,
            profilePictureUrl: data.profilePictureUrl,
          });
        }
      });

      tiktokConnection.on('like', (data) => {
        if (win && !win.isDestroyed()) {
          win.webContents.send('tiktok:event', {
            type: 'like',
            username: data.uniqueId,
            nickname: data.nickname,
            profilePictureUrl: data.profilePictureUrl,
            likeCount: data.likeCount,
            totalLikeCount: data.totalLikeCount,
          });
        }
      });

      tiktokConnection.on('disconnected', () => {
        isConnected = false;
        if (win && !win.isDestroyed()) {
          win.webContents.send('tiktok:status-change', {
            connected: false,
            username,
          });
        }
      });

      return { success: true, roomId: state.roomId };
    } catch (error) {
      isConnected = false;
      console.error('[TikTok] Connection error:', error.message);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('tiktok:disconnect', () => {
    isConnected = false;

    // Force send status change to renderer immediately
    const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
    if (win && !win.isDestroyed()) {
      win.webContents.send('tiktok:status-change', {
        connected: false,
      });
    }

    if (tiktokConnection) {
      console.log('[TikTok] Disconnecting from stream...');
      tiktokConnection.disconnect();
      tiktokConnection = null;
    }
    return { success: true };
  });

  ipcMain.handle('tiktok:status', () => {
    return { connected: isConnected };
  });
}

module.exports = { registerTiktokHandlers };
