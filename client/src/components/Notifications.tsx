import { useState, useEffect, useRef } from 'react';

interface Notification {
  notificationId: number;
  userId: any;
  type: any;
  message: string;
  roomId?: number;
  isRead: boolean;
  createdAt: any;
}

interface NotificationsProps {
  connection: any;
  notifications: Notification[];
  currentUserIdentity: string;
  onNotificationClick?: (notification: Notification) => void;
}

interface ToastNotification {
  id: string;
  notification: Notification;
  expiresAt: number;
}

interface NotificationSettings {
  soundEnabled: boolean;
  titleFlashEnabled: boolean;
  browserNotificationsEnabled: boolean;
}

export function Notifications({
  connection,
  notifications,
  currentUserIdentity,
  onNotificationClick,
}: NotificationsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const prevNotificationsRef = useRef<Notification[]>([]);
  const titleFlashIntervalRef = useRef<number | null>(null);
  const originalTitleRef = useRef<string>(document.title);

  // Load settings from localStorage
  const [settings, setSettings] = useState<NotificationSettings>(() => {
    const saved = localStorage.getItem('notificationSettings');
    if (saved) {
      return JSON.parse(saved);
    }
    return {
      soundEnabled: true,
      titleFlashEnabled: true,
      browserNotificationsEnabled: false,
    };
  });

  // Save settings to localStorage
  useEffect(() => {
    localStorage.setItem('notificationSettings', JSON.stringify(settings));
  }, [settings]);

  // Filter notifications for current user
  const userNotifications = notifications.filter(
    (n) => n.userId.toHexString() === currentUserIdentity
  );

  const unreadCount = userNotifications.filter((n) => !n.isRead).length;

  // Check browser notification permission
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'granted') {
      setSettings(prev => ({ ...prev, browserNotificationsEnabled: true }));
    }
  }, []);

  // Stop title flashing when user focuses the window
  useEffect(() => {
    const handleFocus = () => {
      stopTitleFlash();
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        stopTitleFlash();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      stopTitleFlash();
    };
  }, []);

  // Play notification sound
  const playNotificationSound = () => {
    if (!settings.soundEnabled) return;

    try {
      // Create a simple beep using Web Audio API
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.frequency.value = 800; // Frequency in Hz
      oscillator.type = 'sine';

      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);

      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.5);
    } catch (error) {
      console.error('Error playing notification sound:', error);
    }
  };

  // Start flashing the title bar
  const startTitleFlash = (message: string) => {
    if (!settings.titleFlashEnabled) return;
    if (titleFlashIntervalRef.current) return; // Already flashing

    let isOriginal = true;
    titleFlashIntervalRef.current = window.setInterval(() => {
      document.title = isOriginal ? message : originalTitleRef.current;
      isOriginal = !isOriginal;
    }, 1000); // Flash every second
  };

  // Stop flashing the title bar
  const stopTitleFlash = () => {
    if (titleFlashIntervalRef.current) {
      window.clearInterval(titleFlashIntervalRef.current);
      titleFlashIntervalRef.current = null;
      document.title = originalTitleRef.current;
    }
  };

  const requestBrowserNotificationPermission = async () => {
    if (!('Notification' in window)) {
      console.warn('Browser notifications not supported');
      return;
    }

    if (Notification.permission === 'granted') {
      setSettings(prev => ({ ...prev, browserNotificationsEnabled: true }));
      return;
    }

    if (Notification.permission !== 'denied') {
      const permission = await Notification.requestPermission();
      setSettings(prev => ({ ...prev, browserNotificationsEnabled: permission === 'granted' }));
    }
  };

  // Show browser notification
  const showBrowserNotification = (notification: Notification) => {
    if (!settings.browserNotificationsEnabled || Notification.permission !== 'granted') {
      return;
    }

    const title = getNotificationTitle(notification);
    const options = {
      body: notification.message,
      icon: '/checkers-icon.png', // Add your icon path
      badge: '/checkers-badge.png', // Add your badge path
      tag: `notification-${notification.notificationId}`,
      requireInteraction: false,
      silent: false,
    };

    const browserNotif = new Notification(title, options);

    browserNotif.onclick = () => {
      window.focus();
      if (onNotificationClick) {
        onNotificationClick(notification);
      }
      browserNotif.close();
    };
  };

  // Detect new notifications and show toasts
  useEffect(() => {
    const prevNotifications = prevNotificationsRef.current;
    const newNotifications = userNotifications.filter(
      (n) =>
        !prevNotifications.some((prev) => prev.notificationId === n.notificationId)
    );

    if (newNotifications.length > 0) {
      console.log('🔔 New notifications:', newNotifications);

      // Play sound for new notifications
      playNotificationSound();

      // Flash title if window is not focused or hidden
      if (document.hidden || !document.hasFocus()) {
        const firstNotification = newNotifications[0];
        const title = getNotificationTitle(firstNotification);
        startTitleFlash(`🔔 ${title}`);
      }

      newNotifications.forEach((notification) => {
        // Add toast
        const toastId = `toast-${notification.notificationId}-${Date.now()}`;
        const expiresAt = Date.now() + 5000; // 5 seconds

        setToasts((prev) => [
          ...prev,
          { id: toastId, notification, expiresAt },
        ]);

        // Show browser notification if enabled
        showBrowserNotification(notification);

        // Auto-remove toast after 5 seconds
        setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== toastId));
        }, 5000);
      });
    }

    prevNotificationsRef.current = userNotifications;
  }, [userNotifications, settings]);

  // Close panel when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleMarkAsRead = (notificationId: number) => {
    if (connection) {
      try {
        connection.reducers.markNotificationAsRead(notificationId);
      } catch (err) {
        console.error('Error marking notification as read:', err);
      }
    }
  };

  const handleMarkAllAsRead = () => {
    const unreadNotifications = userNotifications.filter((n) => !n.isRead);
    unreadNotifications.forEach((n) => handleMarkAsRead(n.notificationId));
  };

  const handleClearAll = () => {
    userNotifications.forEach((n) => {
      if (connection) {
        try {
          connection.reducers.deleteNotification(n.notificationId);
        } catch (err) {
          console.error('Error deleting notification:', err);
        }
      }
    });
  };

  const handleNotificationClick = (notification: Notification) => {
    if (!notification.isRead) {
      handleMarkAsRead(notification.notificationId);
    }

    if (onNotificationClick) {
      onNotificationClick(notification);
    }

    setIsOpen(false);
  };

  const getNotificationIcon = (type: any) => {
    const tag = type?.tag;
    switch (tag) {
      case 'GameStarted':
        return '🎮';
      case 'YourTurn':
        return '⏰';
      case 'PlayerJoined':
        return '👋';
      case 'GameFinished':
        return '🏁';
      case 'OpponentLeft':
        return '👋';
      default:
        return '📢';
    }
  };

  const getNotificationTitle = (notification: Notification) => {
    const tag = notification.type?.tag;
    switch (tag) {
      case 'GameStarted':
        return 'Game Started!';
      case 'YourTurn':
        return 'Your Turn!';
      case 'PlayerJoined':
        return 'Player Joined';
      case 'GameFinished':
        return 'Game Finished';
      case 'OpponentLeft':
        return 'Opponent Left';
      default:
        return 'Notification';
    }
  };

  const formatTime = (timestamp: any) => {
    const date = new Date(timestamp.MicrosecondsSinceUnixEpoch / 1000);
    const now = new Date();
    const diff = now.getTime() - date.getTime();

    // Less than 1 minute
    if (diff < 60000) {
      return 'Just now';
    }

    // Less than 1 hour
    if (diff < 3600000) {
      const minutes = Math.floor(diff / 60000);
      return `${minutes}m ago`;
    }

    // Less than 24 hours
    if (diff < 86400000) {
      const hours = Math.floor(diff / 3600000);
      return `${hours}h ago`;
    }

    // More than 24 hours
    const days = Math.floor(diff / 86400000);
    return `${days}d ago`;
  };

  return (
    <>
      {/* Toast Notifications */}
      <div className="toast-container">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="toast-notification"
            onClick={() => handleNotificationClick(toast.notification)}
          >
            <div className="toast-icon">
              {getNotificationIcon(toast.notification.type)}
            </div>
            <div className="toast-content">
              <div className="toast-title">
                {getNotificationTitle(toast.notification)}
              </div>
              <div className="toast-message">{toast.notification.message}</div>
            </div>
            <button
              className="toast-close"
              onClick={(e) => {
                e.stopPropagation();
                setToasts((prev) => prev.filter((t) => t.id !== toast.id));
              }}
            >
              ×
            </button>
          </div>
        ))}
      </div>

      {/* Notification Bell */}
      <div className="notification-bell-container" ref={panelRef}>
        <button
          className="notification-bell"
          onClick={() => setIsOpen(!isOpen)}
          title="Notifications"
        >
          🔔
          {unreadCount > 0 && (
            <span className="notification-badge">{unreadCount}</span>
          )}
        </button>

        {/* Notification Panel */}
        {isOpen && (
          <div className="notification-panel">
            <div className="notification-panel-header">
              <h3>Notifications</h3>
              <div className="notification-panel-actions">
                <button
                  className="btn btn-small"
                  onClick={() => setShowSettings(!showSettings)}
                  title="Notification settings"
                >
                  ⚙️
                </button>
                {unreadCount > 0 && (
                  <button
                    className="btn btn-small"
                    onClick={handleMarkAllAsRead}
                  >
                    Mark all read
                  </button>
                )}
                {userNotifications.length > 0 && (
                  <button
                    className="btn btn-small btn-danger"
                    onClick={handleClearAll}
                  >
                    Clear all
                  </button>
                )}
              </div>
            </div>

            {/* Settings Panel */}
            {showSettings && (
              <div className="notification-settings">
                <h4>Notification Settings</h4>
                <div className="settings-list">
                  <div className="setting-item">
                    <label>
                      <input
                        type="checkbox"
                        checked={settings.soundEnabled}
                        onChange={(e) => setSettings(prev => ({ ...prev, soundEnabled: e.target.checked }))}
                      />
                      <span>🔊 Sound alerts</span>
                    </label>
                    <p className="setting-description">Play a beep when new notifications arrive</p>
                  </div>

                  <div className="setting-item">
                    <label>
                      <input
                        type="checkbox"
                        checked={settings.titleFlashEnabled}
                        onChange={(e) => setSettings(prev => ({ ...prev, titleFlashEnabled: e.target.checked }))}
                      />
                      <span>✨ Title bar flash</span>
                    </label>
                    <p className="setting-description">Flash the browser tab title when window is not focused</p>
                  </div>

                  <div className="setting-item">
                    <label>
                      <input
                        type="checkbox"
                        checked={settings.browserNotificationsEnabled}
                        onChange={(e) => {
                          if (e.target.checked && Notification.permission !== 'granted') {
                            requestBrowserNotificationPermission();
                          } else {
                            setSettings(prev => ({ ...prev, browserNotificationsEnabled: e.target.checked }));
                          }
                        }}
                        disabled={settings.browserNotificationsEnabled && Notification.permission !== 'granted'}
                      />
                      <span>🔔 Browser notifications</span>
                    </label>
                    <p className="setting-description">
                      Show native OS notifications
                      {Notification.permission === 'denied' && (
                        <span className="permission-denied"> (Permission denied - check browser settings)</span>
                      )}
                      {Notification.permission === 'default' && !settings.browserNotificationsEnabled && (
                        <span className="permission-needed"> (Click to request permission)</span>
                      )}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="notification-panel-content">
              {userNotifications.length === 0 ? (
                <div className="notification-empty">
                  <p>No notifications yet</p>
                </div>
              ) : (
                userNotifications
                  .sort((a, b) => b.notificationId - a.notificationId)
                  .map((notification) => (
                    <div
                      key={notification.notificationId}
                      className={`notification-item ${
                        notification.isRead ? 'read' : 'unread'
                      }`}
                      onClick={() => handleNotificationClick(notification)}
                    >
                      <div className="notification-icon">
                        {getNotificationIcon(notification.type)}
                      </div>
                      <div className="notification-content">
                        <div className="notification-title">
                          {getNotificationTitle(notification)}
                        </div>
                        <div className="notification-message">
                          {notification.message}
                        </div>
                        <div className="notification-time">
                          {formatTime(notification.createdAt)}
                        </div>
                      </div>
                      {!notification.isRead && (
                        <div className="notification-unread-dot"></div>
                      )}
                    </div>
                  ))
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
