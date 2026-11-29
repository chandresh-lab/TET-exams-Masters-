import React, { useState, useEffect } from 'react';
import { 
  Bell, 
  BellRing, 
  X, 
  CheckCheck, 
  Flame, 
  BookOpen, 
  Sparkles, 
  Clock, 
  ArrowRight,
  ShieldAlert,
  Send,
  CheckCircle2,
  Ticket,
  Link2,
  ExternalLink
} from 'lucide-react';
import { AppNotification, NotificationType } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { 
  fetchAllNotifications, 
  markNotificationAsRead, 
  markAllNotificationsAsRead, 
  requestFCMToken, 
  sendInstantStudyReminder,
  getReminderSettings,
  saveReminderSettings
} from '../firebase/messaging';

interface NotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToExams: () => void;
  onNavigateToJobs?: () => void;
  onNavigateToAdmin?: () => void;
  onNavigateToTickets?: () => void;
  onNotificationsUpdated?: () => void;
}

export const NotificationModal: React.FC<NotificationModalProps> = ({
  isOpen,
  onClose,
  onNavigateToExams,
  onNavigateToJobs,
  onNavigateToAdmin,
  onNavigateToTickets,
  onNotificationsUpdated
}) => {
  const { language } = useLanguage();
  const { currentUser, isAdmin, isAuthorizedForTests } = useAuth();

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [filterType, setFilterType] = useState<'all' | NotificationType>('all');
  const [isPushEnabled, setIsPushEnabled] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<string>('default');
  const [sendingTestAlert, setSendingTestAlert] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadNotifications();
      checkPushStatus();
    }
  }, [isOpen, isAuthorizedForTests, currentUser?.uid]);

  const loadNotifications = async () => {
    const list = await fetchAllNotifications({
      uid: currentUser?.uid,
      email: currentUser?.email,
      isAdmin,
    });
    const visibleList = isAuthorizedForTests
      ? list
      : list.filter((n) => n.type !== 'govt_job');
    setNotifications(visibleList);
    if (!isAuthorizedForTests && filterType === 'govt_job') {
      setFilterType('all');
    }
    if (onNotificationsUpdated) onNotificationsUpdated();
  };

  const checkPushStatus = () => {
    if ('Notification' in window) {
      setPermissionStatus(Notification.permission);
      setIsPushEnabled(Notification.permission === 'granted');
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleEnablePush = async () => {
    const token = await requestFCMToken(currentUser?.uid);
    checkPushStatus();
    if (token || ('Notification' in window && Notification.permission === 'granted')) {
      setIsPushEnabled(true);
      showToast(
        language === 'hi'
          ? '✅ दैनिक अध्ययन रिमाइंडर और नए टेस्ट नोटिफिकेशन सक्रिय हो गए हैं!'
          : '✅ Daily study reminders and new test notifications are now active!'
      );
    } else {
      showToast(
        language === 'hi'
          ? 'कृपया ब्राउज़र सेटिंग्स में नोटिफिकेशन की अनुमति प्रदान करें।'
          : 'Please enable notifications permission in your browser settings.'
      );
    }
  };

  const handleSendTestAlert = async () => {
    setSendingTestAlert(true);
    try {
      await sendInstantStudyReminder(language);
      await loadNotifications();
      showToast(
        language === 'hi'
          ? '🔔 अभ्यास रिमाइंडर आपके डिवाइस पर भेज दिया गया है!'
          : '🔔 Study practice alert dispatched to your device!'
      );
    } catch (e) {
      console.warn(e);
    } finally {
      setSendingTestAlert(false);
    }
  };

  const handleMarkOne = (id: string) => {
    markNotificationAsRead(id);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    if (onNotificationsUpdated) onNotificationsUpdated();
  };

  const handleMarkAll = () => {
    markAllNotificationsAsRead();
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    if (onNotificationsUpdated) onNotificationsUpdated();
    showToast(
      language === 'hi' 
        ? 'सभी सूचनाएं पढ़ी हुई चिह्नित कर दी गई हैं।' 
        : 'All notifications marked as read.'
    );
  };

  if (!isOpen) return null;

  const filteredNotifs = filterType === 'all' 
    ? notifications 
    : notifications.filter(n => n.type === filterType);

  const unreadCount = notifications.filter(n => !n.read).length;

  const formatTime = (ts: string) => {
    try {
      const diffMs = Date.now() - new Date(ts).getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 1) return language === 'hi' ? 'अभी-अभी' : 'Just now';
      if (diffMins < 60) return language === 'hi' ? `${diffMins} मिनट पहले` : `${diffMins}m ago`;
      if (diffHours < 24) return language === 'hi' ? `${diffHours} घंटे पहले` : `${diffHours}h ago`;
      return language === 'hi' ? `${diffDays} दिन पहले` : `${diffDays}d ago`;
    } catch {
      return '';
    }
  };

  const getIconForType = (type: NotificationType) => {
    switch (type) {
      case 'ticket_update':
        return <Ticket className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />;
      case 'govt_job':
        return <Send className="w-5 h-5 text-tm-accent" />;
      case 'daily_reminder':
        return <Flame className="w-5 h-5 text-amber-700 dark:text-amber-400" />;
      case 'new_mock_test':
        return <BookOpen className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />;
      case 'streak_alert':
        return <Sparkles className="w-5 h-5 text-tm-accent" />;
      default:
        return <Bell className="w-5 h-5 text-sky-700 dark:text-sky-400" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div 
        className="bg-tm-bg border border-tm-border w-full max-w-2xl rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-tm-border bg-tm-surface-deep flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-tm-accent/10 border border-tm-accent/30 flex items-center justify-center text-tm-accent">
              <BellRing className="w-5 h-5 text-tm-accent" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-extrabold text-tm-text">
                  {isAuthorizedForTests
                    ? language === 'hi'
                      ? 'सूचनाएं व सरकारी नौकरी अलर्ट'
                      : 'Notifications & Govt Job Alerts'
                    : language === 'hi'
                      ? 'अध्ययन सूचनाएं एवं अपडेट'
                      : 'Study Notifications & Updates'}
                </h3>
                {unreadCount > 0 && (
                  <span className="text-xs font-bold text-tm-accent tabular-nums">
                    · {unreadCount} {language === 'hi' ? 'नए' : 'New'}
                  </span>
                )}
              </div>
              <p className="text-xs text-tm-text-muted">
                {isAuthorizedForTests
                  ? 'Firebase Cloud Messaging (FCM) · UPTET, CTET & Official Recruitment Updates'
                  : 'Firebase Cloud Messaging (FCM) · UPTET & CTET Study Alerts (Login for Govt Jobs)'}
              </p>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="p-2 text-tm-text-muted hover:text-tm-text rounded-lg hover:bg-tm-surface-alt transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toast Notification Banner */}
        {toastMessage && (
          <div className="bg-tm-accent text-tm-accent-fg font-bold text-xs sm:text-sm px-4 py-2 flex items-center justify-center gap-2 shadow-md">
            <CheckCircle2 className="w-4 h-4" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Daily Reminder & FCM Push Activation Banner */}
        <div className="p-4 bg-tm-surface border-b border-tm-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-700 dark:text-amber-400 shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs sm:text-sm">
                <span className="font-bold text-tm-text">
                  {language === 'hi' ? 'दैनिक अध्ययन व भर्ती पुश अलर्ट' : 'Study & Govt Job Push Alerts'}
                </span>
                <span className="text-tm-text-muted">·</span>
                {isPushEnabled ? (
                  <span className="text-emerald-700 dark:text-emerald-400 text-xs font-bold">
                    {language === 'hi' ? 'सक्रिय' : 'Active'}
                  </span>
                ) : (
                  <span className="text-amber-700 dark:text-amber-400 text-xs font-bold">
                    {language === 'hi' ? 'निष्क्रिय' : 'Disabled'}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-tm-text-muted">
                {language === 'hi' 
                  ? 'सरकारी नौकरी अधिसूचना व दैनिक मॉक टेस्ट अलर्ट सीधे अपने डिवाइस पर पाएं'
                  : 'Receive official govt job broadcasts and daily study alerts on your device'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {!isPushEnabled ? (
              <button
                onClick={handleEnablePush}
                className="flex-1 sm:flex-none bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-bold text-xs px-3.5 py-2 rounded-xl transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>{language === 'hi' ? 'अलर्ट चालू करें' : 'Enable Alerts'}</span>
              </button>
            ) : null}

            <button
              onClick={handleSendTestAlert}
              disabled={sendingTestAlert}
              title="Test notification trigger"
              className="flex-1 sm:flex-none bg-tm-bg hover:bg-tm-surface-alt text-tm-text border border-tm-border font-semibold text-xs px-3 py-2 rounded-xl transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5 text-tm-accent" />
              <span>{sendingTestAlert ? '...' : (language === 'hi' ? 'टेस्ट अलर्ट भेजें' : 'Send Test Alert')}</span>
            </button>
          </div>
        </div>

        {/* Matched Job Alerts Status Strip */}
        {(() => {
          try {
            const raw = localStorage.getItem('tet_master_user_job_alert_pref_v1');
            const pref = raw ? (JSON.parse(raw) as { qualification?: string; department?: string; state?: string }) : null;
            if (!pref) return null;
            return (
              <div className="px-4 py-2 bg-tm-bg border-b border-tm-border text-[11px] text-tm-text-muted flex flex-wrap items-center justify-between gap-2">
                <span>
                  {language === 'hi' ? 'सक्रिय जॉब अलर्ट फ़िल्टर:' : 'Active Job Alert Filter:'}{' '}
                  <strong className="text-tm-accent">{pref.qualification || 'All'}</strong> ·{' '}
                  <strong className="text-tm-text">{pref.department || 'All Dept'}</strong> ·{' '}
                  <strong className="text-tm-text">{pref.state || 'All States'}</strong>
                </span>
              </div>
            );
          } catch {
            return null;
          }
        })()}

        {/* Filter Tabs */}
        <div className="flex items-center gap-1 px-4 pt-3 pb-2 border-b border-tm-border overflow-x-auto scrollbar-none text-xs font-bold">
          <button
            onClick={() => setFilterType('all')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
              filterType === 'all'
                ? 'bg-tm-accent text-tm-accent-fg'
                : 'text-tm-text-muted hover:text-tm-text hover:bg-tm-surface-alt'
            }`}
          >
            {language === 'hi' ? 'सभी' : 'All'} ({notifications.length})
          </button>
          {isAuthorizedForTests && (
            <button
              onClick={() => setFilterType('govt_job')}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors flex items-center gap-1 ${
                filterType === 'govt_job'
                  ? 'bg-tm-accent text-tm-accent-fg'
                  : 'text-tm-text-muted hover:text-tm-text hover:bg-tm-surface-alt'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              {language === 'hi' ? 'सरकारी नौकरी' : 'Govt Jobs'}
            </button>
          )}
          <button
            onClick={() => setFilterType('new_mock_test')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors flex items-center gap-1 ${
              filterType === 'new_mock_test'
                ? 'bg-tm-accent text-tm-accent-fg'
                : 'text-tm-text-muted hover:text-tm-text hover:bg-tm-surface-alt'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            {language === 'hi' ? 'मॉक टेस्ट' : 'Mock Tests'}
          </button>
          <button
            onClick={() => setFilterType('daily_reminder')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors flex items-center gap-1 ${
              filterType === 'daily_reminder'
                ? 'bg-tm-accent text-tm-accent-fg'
                : 'text-tm-text-muted hover:text-tm-text hover:bg-tm-surface-alt'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            {language === 'hi' ? 'दैनिक रिमाइंडर' : 'Daily Reminders'}
          </button>
          <button
            onClick={() => setFilterType('ticket_update')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors flex items-center gap-1 ${
              filterType === 'ticket_update'
                ? 'bg-tm-accent text-tm-accent-fg'
                : 'text-tm-text-muted hover:text-tm-text hover:bg-tm-surface-alt'
            }`}
          >
            <Ticket className="w-3.5 h-3.5" />
            {language === 'hi' ? 'टिकट अपडेट' : 'Ticket Updates'}
          </button>
          <button
            onClick={() => setFilterType('streak_alert')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors flex items-center gap-1 ${
              filterType === 'streak_alert'
                ? 'bg-tm-accent text-tm-accent-fg'
                : 'text-tm-text-muted hover:text-tm-text hover:bg-tm-surface-alt'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {language === 'hi' ? 'स्ट्रीक' : 'Streaks'}
          </button>
        </div>

        {/* Notifications Scroll List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filteredNotifs.length === 0 ? (
            <div className="py-12 text-center text-tm-text-muted">
              <Bell className="w-10 h-10 mx-auto text-tm-text-muted mb-2 opacity-50" />
              <p className="text-sm font-semibold">
                {language === 'hi' ? 'इस श्रेणी में कोई नई सूचना नहीं है।' : 'No notifications in this category.'}
              </p>
            </div>
          ) : (
            filteredNotifs.map((n) => (
              <div
                key={n.id}
                onClick={() => handleMarkOne(n.id)}
                className={`p-4 rounded-xl border transition-colors cursor-pointer relative ${
                  n.read
                    ? 'bg-tm-surface/60 border-tm-border opacity-85 hover:opacity-100'
                    : 'bg-tm-surface border-tm-accent/50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-tm-bg border border-tm-border flex items-center justify-center shrink-0 mt-0.5">
                    {getIconForType(n.type)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1 text-xs text-tm-text-muted tabular-nums">
                      <span className="font-bold text-tm-accent">
                        {n.type === 'ticket_update'
                          ? (language === 'hi' ? 'सहायता टिकट अपडेट' : 'Ticket Status Update')
                          : n.type === 'govt_job'
                            ? (language === 'hi' ? 'सरकारी नौकरी अपडेट' : 'Govt Job Update')
                            : n.type === 'daily_reminder'
                              ? (language === 'hi' ? 'दैनिक रिमाइंडर' : 'Daily Reminder')
                              : n.type === 'new_mock_test'
                                ? (language === 'hi' ? 'नया मॉक टेस्ट' : 'New Mock Test')
                                : n.type === 'streak_alert'
                                  ? (language === 'hi' ? 'स्ट्रीक अलर्ट' : 'Streak Alert')
                                  : 'Exam Alert'}
                      </span>
                      {n.organization && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-tm-text-soft font-medium">{n.organization}</span>
                        </>
                      )}
                      {n.state && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-tm-text font-semibold">{n.state}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatTime(n.timestamp)}
                      </span>
                      {!n.read && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                            {language === 'hi' ? 'अपठित' : 'Unread'}
                          </span>
                        </>
                      )}
                    </div>

                    <h4 className="text-sm sm:text-base font-bold text-tm-text mb-1 leading-snug">
                      {language === 'hi' ? n.titleHi : n.titleEn}
                    </h4>

                    <p className="text-xs sm:text-sm text-tm-text-soft leading-relaxed mb-2">
                      {language === 'hi' ? n.messageHi : n.messageEn}
                    </p>

                    {n.type === 'govt_job' ? (
                      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1.5 text-[11px] text-tm-text-soft bg-tm-bg/70 border border-tm-border/80 rounded-lg px-3 py-2 mb-2.5 tabular-nums">
                        {n.postName && (
                          <div className="sm:col-span-2 lg:col-span-3 truncate">
                            <dt className="inline text-tm-text-muted">
                              {language === 'hi' ? 'पद नाम: ' : 'Post Name: '}
                            </dt>
                            <dd className="inline font-bold text-tm-text">{n.postName}</dd>
                          </div>
                        )}
                        {n.state && (
                          <div className="truncate">
                            <dt className="inline text-tm-text-muted">
                              {language === 'hi' ? 'राज्य / क्षेत्र: ' : 'State / Scope: '}
                            </dt>
                            <dd className="inline font-semibold text-tm-text">
                              {n.state}
                              {n.jobScope ? ` (${n.jobScope})` : ''}
                            </dd>
                          </div>
                        )}
                        {n.vacancies && (
                          <div className="truncate">
                            <dt className="inline text-tm-text-muted">
                              {language === 'hi' ? 'रिक्तियां: ' : 'Vacancies: '}
                            </dt>
                            <dd className="inline font-semibold text-tm-accent">{n.vacancies}</dd>
                          </div>
                        )}
                        {n.notificationReleaseDate && (
                          <div className="truncate">
                            <dt className="inline text-tm-text-muted">
                              {language === 'hi' ? 'जारी तिथि: ' : 'Released: '}
                            </dt>
                            <dd className="inline font-semibold text-tm-text">{n.notificationReleaseDate}</dd>
                          </div>
                        )}
                        {n.applicationStartDate && (
                          <div className="truncate">
                            <dt className="inline text-tm-text-muted">
                              {language === 'hi' ? 'आवेदन प्रारंभ: ' : 'Apply Start: '}
                            </dt>
                            <dd className="inline font-semibold text-tm-text">{n.applicationStartDate}</dd>
                          </div>
                        )}
                        {n.lastDate && (
                          <div className="truncate">
                            <dt className="inline text-tm-text-muted">
                              {language === 'hi' ? 'अंतिम तिथि: ' : 'Last Date: '}
                            </dt>
                            <dd className="inline font-semibold text-amber-700 dark:text-amber-400">{n.lastDate}</dd>
                          </div>
                        )}
                        {n.examDate && (
                          <div className="truncate">
                            <dt className="inline text-tm-text-muted">
                              {language === 'hi' ? 'परीक्षा तिथि: ' : 'Exam Date: '}
                            </dt>
                            <dd className="inline font-semibold text-tm-text">{n.examDate}</dd>
                          </div>
                        )}
                        {n.resultDate && (
                          <div className="truncate">
                            <dt className="inline text-tm-text-muted">
                              {language === 'hi' ? 'परिणाम तिथि: ' : 'Result Date: '}
                            </dt>
                            <dd className="inline font-semibold text-tm-text">{n.resultDate}</dd>
                          </div>
                        )}
                      </dl>
                    ) : (
                      (n.vacancies || n.lastDate) && (
                        <p className="text-[11px] text-tm-text-muted mb-2.5 tabular-nums">
                          {n.vacancies ? `${n.vacancies}` : ''}
                          {n.vacancies && n.lastDate ? ' · ' : ''}
                          {n.lastDate ? `${language === 'hi' ? 'तिथि:' : 'Last Date:'} ${n.lastDate}` : ''}
                        </p>
                      )
                    )}

                    {n.type === 'ticket_update' && Array.isArray(n.resources) && n.resources.length > 0 && (
                      <div
                        className="flex flex-wrap gap-1.5 mb-2.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {n.resources
                          .filter((r) => /^https?:\/\//i.test(r.url))
                          .map((r) => (
                            <a
                              key={r.id}
                              href={r.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-tm-bg border border-tm-border hover:border-tm-accent text-xs font-bold text-tm-accent"
                            >
                              <Link2 className="w-3 h-3 shrink-0" />
                              <span className="truncate max-w-[200px]">{r.title}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-tm-border/60">
                      {n.type === 'ticket_update' ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onClose();
                            if (onNavigateToTickets) {
                              onNavigateToTickets();
                            } else {
                              onNavigateToExams();
                            }
                          }}
                          className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
                        >
                          <span>{language === 'hi' ? 'सपोर्ट टिकट पोर्टल खोलें' : 'Open Support Portal'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : n.type === 'govt_job' && (n.applyUrl || n.pdfUrl) ? (
                        <div className="flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          {n.pdfUrl && (
                            <a
                              href={(() => {
                                try {
                                  const host = new URL(n.pdfUrl).hostname;
                                  if (/\.pdf(\?|$)/i.test(n.pdfUrl) && /(^|\.)(gov\.in|nic\.in|ac\.in)$/i.test(host)) {
                                    return `/api/jobs/download-pdf?url=${encodeURIComponent(n.pdfUrl)}&name=${encodeURIComponent(n.organization || 'govt-job-notice')}`;
                                  }
                                } catch {
                                  // Fall back to direct URL
                                }
                                return n.pdfUrl;
                              })()}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 rounded-lg bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-xs font-semibold text-tm-text flex items-center gap-1"
                            >
                              <span>{language === 'hi' ? 'नोटिफिकेशन PDF' : 'Notification PDF'}</span>
                              <ArrowRight className="w-3 h-3 text-tm-accent" />
                            </a>
                          )}
                          {n.applyUrl && (
                            <a
                              href={n.applyUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 rounded-lg bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-bold flex items-center gap-1"
                            >
                              <span>{language === 'hi' ? 'ऑनलाइन आवेदन करें' : 'Direct Apply'}</span>
                              <ArrowRight className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onClose();
                            onNavigateToExams();
                          }}
                          className="text-xs font-bold text-tm-accent hover:underline flex items-center gap-1"
                        >
                          <span>
                            {n.type === 'new_mock_test'
                              ? (language === 'hi' ? 'नया टेस्ट शुरू करें' : 'Start New Test')
                              : (language === 'hi' ? 'दैनिक अभ्यास करें' : 'Practice Now')}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {!n.read && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMarkOne(n.id);
                          }}
                          className="text-[11px] text-tm-text-muted hover:text-tm-text"
                        >
                          {language === 'hi' ? 'पढ़ा हुआ चिह्नित करें' : 'Mark as read'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-3 sm:p-4 border-t border-tm-border bg-tm-surface-deep flex flex-wrap items-center justify-between gap-2">
          {unreadCount > 0 ? (
            <button
              onClick={handleMarkAll}
              className="text-xs font-bold text-tm-text-soft hover:text-tm-text flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-tm-surface-alt transition-colors"
            >
              <CheckCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>{language === 'hi' ? 'सभी को पढ़ा हुआ मार्क करें' : 'Mark All as Read'}</span>
            </button>
          ) : (
            <span className="text-xs text-tm-text-muted flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              {language === 'hi' ? 'सभी सूचनाएं अद्यतित हैं' : 'All notifications up to date'}
            </span>
          )}

          <div className="flex items-center gap-2">
            {isAuthorizedForTests && onNavigateToJobs && (
              <button
                onClick={() => {
                  onClose();
                  onNavigateToJobs();
                }}
                className="bg-tm-accent/15 text-tm-accent border border-tm-accent/40 hover:bg-tm-accent/25 text-xs font-bold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1"
              >
                <span>{language === 'hi' ? 'नौकरी पोर्टल्स खोलें' : 'Open Jobs Portals'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {isAdmin && onNavigateToAdmin && (
              <button
                onClick={() => {
                  onClose();
                  onNavigateToAdmin();
                }}
                className="bg-red-500/20 text-red-400 border border-red-500/40 hover:bg-red-500/30 text-xs font-bold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>{language === 'hi' ? 'एडमिन प्रसारण' : 'Admin Broadcast'}</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="bg-tm-border hover:bg-tm-surface-hover text-tm-text text-xs font-bold px-4 py-1.5 rounded-lg transition-colors"
            >
              {language === 'hi' ? 'बंद करें' : 'Close'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
