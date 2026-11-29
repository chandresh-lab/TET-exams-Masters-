import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  Film,
  Link2,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  ThumbsUp,
  Trash2,
  UploadCloud,
  Video,
  X,
  Youtube,
} from 'lucide-react';
import {
  YouTubeAspectRatio,
  YouTubeAutomationSchedule,
  YouTubePrivacyStatus,
  YouTubeTopicTemplate,
  YouTubeVideoRecord,
  YouTubeVisualStyle,
} from '../types';
import {
  ConnectedYouTubeChannel,
  connectYouTubeWithGoogle,
  deleteYouTubeVideoRecord,
  disconnectYouTubeMemoryToken,
  fetchYouTubeAdminState,
  fetchYouTubeVideoStatsLive,
  getInMemoryYouTubeChannel,
  getInMemoryYouTubeToken,
  prepareTodayYouTubeSlots,
  renderAiVideoForYouTube,
  saveYouTubeScheduleConfig,
  saveYouTubeVideoRecord,
  updateYouTubeVideoRecord,
  uploadVideoToYouTube,
  YOUTUBE_VIDEOS_UPDATED_EVENT,
} from '../utils/youtubeService';

interface YouTubeAutomationAdminPanelProps {
  language: 'hi' | 'en';
  adminEmail?: string;
  onNotify?: (message: string, type?: 'success' | 'error') => void;
}

const DEFAULT_EXAMPLE_TITLE =
  'UPTET & CTET 2026: Top 5 Child Development (CDP) Principles | TET MASTER';
const DEFAULT_EXAMPLE_PROMPT =
  'Create an engaging bilingual classroom lesson covering 5 high-yield Child Development & Pedagogy principles (Jean Piaget stages, Vygotsky ZPD, Kohlberg moral stages, NCF 2005, and NEP 2020 5+3+3+4) with a quick exam tip for UPTET & CTET aspirants.';

const VISUAL_STYLE_META: Record<
  YouTubeVisualStyle,
  { labelEn: string; labelHi: string; badgeClass: string; descEn: string }
> = {
  'cartoon-teacher': {
    labelEn: 'Cartoon Teacher',
    labelHi: 'कार्टून शिक्षक',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35',
    descEn: 'Animated teacher & chalkboard',
  },
  sketchbook: {
    labelEn: 'Sketchbook',
    labelHi: 'स्केचबुक डूडल',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/35',
    descEn: 'Ivory notebook & live ink sketches',
  },
  'diagram-pro': {
    labelEn: 'Diagram Pro',
    labelHi: 'डायग्राम प्रो',
    badgeClass: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/35',
    descEn: 'Studio dark-slate motion diagrams',
  },
};

const ALL_VISUAL_STYLES: YouTubeVisualStyle[] = ['cartoon-teacher', 'sketchbook', 'diagram-pro'];

function buildSeoDescription(baseSummary: string): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin.replace(/\/+$/, '')
      : 'https://ais-pre-3qt67sywo6uanclwpf7hx6-441609729142.asia-northeast1.run.app';
  return (
    `${baseSummary}\n\n` +
    `Attempt Free Bilingual Mock Tests (UPTET, CTET, Super TET & UP TGT/PGT) & Download PDF Score Cards:\n` +
    `${origin}/?utm_source=youtube&utm_medium=ai_video&utm_campaign=aarav_it_solutions_officials\n\n` +
    `Daily Auto AI Educational Videos on @Aarav_IT_Solutions_officials.\n` +
    `#UPTET #CTET #SuperTET #TGT #PGT #TETMaster #AaravITSolutions`
  );
}

export const YouTubeAutomationAdminPanel: React.FC<YouTubeAutomationAdminPanelProps> = ({
  language,
  adminEmail,
  onNotify,
}) => {
  const [loading, setLoading] = useState(true);
  const [videos, setVideos] = useState<YouTubeVideoRecord[]>([]);
  const [schedule, setSchedule] = useState<YouTubeAutomationSchedule | null>(null);
  const [todayDateKey, setTodayDateKey] = useState<string>('');
  const [channelHandle, setChannelHandle] = useState('@Aarav_IT_Solutions_officials');
  const [channelUrl, setChannelUrl] = useState(
    'https://www.youtube.com/@Aarav_IT_Solutions_officials?sub_confirmation=1'
  );

  // Google YouTube OAuth state (token held strictly in memory)
  const [ytToken, setYtToken] = useState<string | null>(() => getInMemoryYouTubeToken());
  const [connectedChannel, setConnectedChannel] = useState<ConnectedYouTubeChannel | null>(() =>
    getInMemoryYouTubeChannel()
  );
  const [connectingOAuth, setConnectingOAuth] = useState(false);

  // Example / Quick Publish Studio state
  const [exampleTopic, setExampleTopic] = useState('UPTET');
  const [exampleTitle, setExampleTitle] = useState(DEFAULT_EXAMPLE_TITLE);
  const [examplePrompt, setExamplePrompt] = useState(DEFAULT_EXAMPLE_PROMPT);
  const [exampleDescription, setExampleDescription] = useState(() =>
    buildSeoDescription(
      'First Official AI Example Lesson for TET MASTER: Child Development & Pedagogy (CDP) top exam principles explained visually.'
    )
  );
  const [exampleTagsInput, setExampleTagsInput] = useState(
    'UPTET, CTET, SuperTET, CDP, TeachingExams, TETMaster, AaravITSolutions'
  );
  const [exampleLang, setExampleLang] = useState<'hi' | 'en'>('hi');
  const [exampleAspect, setExampleAspect] = useState<YouTubeAspectRatio>('16:9');
  const [exampleDuration, setExampleDuration] = useState<number>(20);
  const [exampleStyle, setExampleStyle] = useState<YouTubeVisualStyle>('cartoon-teacher');
  const [examplePrivacy, setExamplePrivacy] = useState<YouTubePrivacyStatus>('public');

  const [renderBusy, setRenderBusy] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [progressText, setProgressText] = useState<string>('');
  const [progressPct, setProgressPct] = useState<number>(0);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [stylePreviews, setStylePreviews] = useState<
    Partial<Record<YouTubeVisualStyle, { blob: Blob; blobUrl: string; promptSignature: string }>>
  >({});
  const [slotPreviews, setSlotPreviews] = useState<Record<string, { blob: Blob; blobUrl: string }>>({});
  const [renderingSlotId, setRenderingSlotId] = useState<string | null>(null);
  const [preparingThreeStyles, setPreparingThreeStyles] = useState(false);

  // Batch & daily schedule state
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [batchPublishing, setBatchPublishing] = useState(false);
  const [autoPublishWhileOpen, setAutoPublishWhileOpen] = useState(false);
  const [newTopicText, setNewTopicText] = useState('');
  const [newTopicCategory, setNewTopicCategory] = useState('UPTET');
  const [newTopicTitle, setNewTopicTitle] = useState('');

  // Vault filters & Modals
  const [vaultFilter, setVaultFilter] = useState<'all' | 'published' | 'scheduled' | 'failed'>('all');
  const [vaultSearch, setVaultSearch] = useState('');
  const [syncingStats, setSyncingStats] = useState(false);

  const [editingVideo, setEditingVideo] = useState<YouTubeVideoRecord | null>(null);
  const [editTagsText, setEditTagsText] = useState('');
  const [syncEditToYouTube, setSyncEditToYouTube] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);

  const [showManualLinkModal, setShowManualLinkModal] = useState(false);
  const [manualUrlInput, setManualUrlInput] = useState('');
  const [manualTitleInput, setManualTitleInput] = useState('');
  const [manualTopicInput, setManualTopicInput] = useState('UPTET');
  const [manualPrivacyInput, setManualPrivacyInput] = useState<YouTubePrivacyStatus>('public');

  const [confirmDeleteVideo, setConfirmDeleteVideo] = useState<YouTubeVideoRecord | null>(null);

  const autoRunBusyRef = useRef(false);

  const notify = (msg: string, type: 'success' | 'error' = 'success') => {
    onNotify?.(msg, type);
  };

  const loadState = async () => {
    setLoading(true);
    try {
      const state = await fetchYouTubeAdminState();
      setTodayDateKey(state.todayDateKey);
      setChannelHandle(state.channelHandle);
      setChannelUrl(state.channelUrl);
      setSchedule(state.schedule);
      setVideos(state.videos);
    } catch (err: any) {
      notify(err?.message || 'Could not load YouTube Admin Vault.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const stylePreviewsRef = useRef(stylePreviews);
  stylePreviewsRef.current = stylePreviews;
  const slotPreviewsRef = useRef(slotPreviews);
  slotPreviewsRef.current = slotPreviews;

  useEffect(() => {
    void loadState();
    const onVideosUpdated = () => {
      if (autoRunBusyRef.current || batchPublishing || uploadBusy) return;
      fetchYouTubeAdminState()
        .then((state) => {
          setTodayDateKey(state.todayDateKey);
          setSchedule(state.schedule);
          setVideos(state.videos);
        })
        .catch(() => {});
    };
    window.addEventListener(YOUTUBE_VIDEOS_UPDATED_EVENT, onVideosUpdated);
    return () => {
      window.removeEventListener(YOUTUBE_VIDEOS_UPDATED_EVENT, onVideosUpdated);
      if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
      Object.values(stylePreviewsRef.current).forEach((item) => {
        if (item?.blobUrl) URL.revokeObjectURL(item.blobUrl);
      });
      Object.values(slotPreviewsRef.current).forEach((item) => {
        if (item?.blobUrl) URL.revokeObjectURL(item.blobUrl);
      });
    };
  }, []);

  const handleConnectYouTube = async () => {
    setConnectingOAuth(true);
    try {
      const res = await connectYouTubeWithGoogle();
      setYtToken(res.accessToken);
      setConnectedChannel(res.channel);
      notify(
        language === 'hi'
          ? `✅ YouTube चैनल "${res.channel.title}" सफलतापूर्वक जुड़ गया!`
          : `✅ Connected YouTube channel "${res.channel.title}" successfully!`
      );
    } catch (err: any) {
      notify(err?.message || 'YouTube authorization was cancelled or failed.', 'error');
    } finally {
      setConnectingOAuth(false);
    }
  };

  const handleDisconnectYouTube = () => {
    disconnectYouTubeMemoryToken();
    setYtToken(null);
    setConnectedChannel(null);
    setAutoPublishWhileOpen(false);
    notify(language === 'hi' ? 'YouTube सेशन डिस्कनेक्ट किया गया।' : 'Disconnected YouTube session.');
  };

  const handlePreviewExampleVideo = async () => {
    if (renderBusy || uploadBusy) return;
    setRenderBusy(true);
    setProgressPct(5);
    setProgressText(language === 'hi' ? 'AI वीडियो स्क्रिप्ट तैयार हो रही है...' : 'Generating AI lesson storyboard...');
    try {
      if (previewBlobUrl) {
        URL.revokeObjectURL(previewBlobUrl);
        setPreviewBlobUrl(null);
      }
      const rendered = await renderAiVideoForYouTube({
        prompt: examplePrompt,
        language: exampleLang,
        aspectRatio: exampleAspect,
        durationSec: exampleDuration,
        visualStyle: exampleStyle,
        onProgress: (stage, pct) => {
          setProgressPct(pct);
          setProgressText(
            stage === 'storyboard'
              ? language === 'hi'
                ? 'AI दृश्य और पाठ तैयार हो रहे हैं...'
                : 'Authoring AI classroom storyboard...'
              : language === 'hi'
                ? `HD वीडियो रेंडर हो रहा है (${pct}%)...`
                : `Rendering HD WebM video (${pct}%)...`
          );
        },
      });
      setPreviewBlob(rendered.blob);
      setPreviewBlobUrl(rendered.blobUrl);
      setProgressPct(100);
      setProgressText(language === 'hi' ? 'प्रीव्यू तैयार है!' : 'AI preview video ready!');
      notify(
        language === 'hi'
          ? '🎬 उदाहरण AI वीडियो तैयार है! आप इसे नीचे देख सकते हैं या सीधे YouTube पर पोस्ट कर सकते हैं।'
          : '🎬 AI preview video ready! Watch it below or publish directly to YouTube.'
      );
    } catch (err: any) {
      notify(err?.message || 'Failed to render preview AI video.', 'error');
      setProgressText('');
      setProgressPct(0);
    } finally {
      setRenderBusy(false);
    }
  };

  const handleGenerateAndUploadExample = async () => {
    if (!ytToken) {
      notify(
        language === 'hi'
          ? 'कृपया पहले ऊपर दिए Google बटन से अपना YouTube चैनल कनेक्ट करें।'
          : 'Please connect your YouTube channel above first before publishing.',
        'error'
      );
      return;
    }
    if (renderBusy || uploadBusy) return;

    setUploadBusy(true);
    try {
      let blobToUpload = previewBlob;
      if (!blobToUpload) {
        setProgressPct(5);
        setProgressText(language === 'hi' ? 'AI उदाहरण वीडियो बनाया जा रहा है...' : 'Creating AI example video...');
        const rendered = await renderAiVideoForYouTube({
          prompt: examplePrompt,
          language: exampleLang,
          aspectRatio: exampleAspect,
          durationSec: exampleDuration,
          visualStyle: exampleStyle,
          onProgress: (stage, pct) => {
            setProgressPct(Math.round(pct * 0.65));
            setProgressText(
              stage === 'storyboard'
                ? language === 'hi'
                  ? 'AI लेसन तैयार हो रहा है...'
                  : 'Generating AI lesson script...'
                : language === 'hi'
                  ? `वीडियो रेंडर हो रहा है (${pct}%)...`
                  : `Rendering video (${pct}%)...`
            );
          },
        });
        blobToUpload = rendered.blob;
        if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
        setPreviewBlob(rendered.blob);
        setPreviewBlobUrl(rendered.blobUrl);
      }

      setProgressText(language === 'hi' ? 'YouTube चैनल पर अपलोड हो रहा है...' : 'Uploading video to YouTube channel...');
      const tags = exampleTagsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const uploaded = await uploadVideoToYouTube({
        accessToken: ytToken,
        videoBlob: blobToUpload,
        title: exampleTitle,
        description: exampleDescription,
        tags,
        privacyStatus: examplePrivacy,
        onProgress: (pct) => setProgressPct(65 + Math.round(pct * 0.3)),
      });

      setProgressText(language === 'hi' ? 'लिंक एडमिन कंसोल में सहेजा जा रहा है...' : 'Saving link to Admin Console...');
      const saved = await saveYouTubeVideoRecord({
        id: `yt_${uploaded.videoId}`,
        youtubeVideoId: uploaded.videoId,
        youtubeUrl: uploaded.youtubeUrl,
        shortUrl: uploaded.shortUrl,
        channelId: connectedChannel?.channelId,
        channelTitle: connectedChannel?.title || channelHandle,
        title: exampleTitle.trim(),
        description: exampleDescription.trim(),
        tags,
        topic: exampleTopic,
        prompt: examplePrompt.trim(),
        language: exampleLang,
        aspectRatio: exampleAspect,
        durationSec: exampleDuration,
        visualStyle: exampleStyle,
        status: 'published',
        privacyStatus: uploaded.privacyStatus,
        isExampleVideo: true,
        thumbnailUrl: uploaded.thumbnailUrl,
        publishedAt: uploaded.publishedAt,
        createdBy: adminEmail,
        notes: 'First example AI video uploaded from Admin Console.',
      });

      setVideos((prev) => [saved, ...prev.filter((v) => v.id !== saved.id)]);
      setProgressPct(100);
      setProgressText(
        language === 'hi'
          ? `✅ YouTube पर प्रकाशित: ${uploaded.youtubeUrl}`
          : `✅ Published to YouTube: ${uploaded.youtubeUrl}`
      );
      notify(
        language === 'hi'
          ? `🎉 पहला उदाहरण AI वीडियो YouTube पर लाइव हो गया और लिंक सुरक्षित कर लिया गया!`
          : `🎉 First example AI video uploaded to YouTube and saved in Admin Vault!`
      );
    } catch (err: any) {
      notify(err?.message || 'YouTube upload failed.', 'error');
    } finally {
      setUploadBusy(false);
    }
  };

  const handlePrepareThreeStylesSameTopic = async () => {
    if (preparingThreeStyles || batchPublishing) return;
    setPreparingThreeStyles(true);
    try {
      const prep = await prepareTodayYouTubeSlots({
        mode: 'same_topic_3_styles',
        forceRefreshPending: true,
        topic: exampleTopic,
        title: exampleTitle,
        prompt: examplePrompt,
        language: exampleLang,
        privacyStatus: examplePrivacy,
        aspectRatio: exampleAspect,
        durationSec: exampleDuration,
      });
      setVideos(prep.videos);
      setSchedule(prep.schedule);
      notify(
        language === 'hi'
          ? `✅ आज (${prep.todayDateKey}) के 3 वीडियो स्लॉट एक ही विषय पर 3 विज़ुअल स्टाइल्स (Cartoon Teacher, Sketchbook, Diagram Pro) के साथ तैयार हो गए!`
          : `✅ Prepared today's (${prep.todayDateKey}) 3 daily slots using the same topic across 3 visual styles!`
      );
    } catch (err: any) {
      notify(err?.message || 'Could not prepare 3 visual style slots.', 'error');
    } finally {
      setPreparingThreeStyles(false);
    }
  };

  const handleGenerateAndPreviewThreeStyles = async () => {
    if (renderBusy || uploadBusy || batchPublishing) return;
    setRenderBusy(true);
    setProgressPct(4);
    const sig = `${examplePrompt.trim()}::${exampleLang}::${exampleAspect}::${exampleDuration}`;
    try {
      for (let i = 0; i < ALL_VISUAL_STYLES.length; i++) {
        const style = ALL_VISUAL_STYLES[i];
        const meta = VISUAL_STYLE_META[style];
        const basePct = Math.round((i / ALL_VISUAL_STYLES.length) * 100);
        setProgressText(
          language === 'hi'
            ? `[${i + 1}/3] ${meta.labelHi} स्टाइल रेंडर हो रहा है...`
            : `[${i + 1}/3] Generating & rendering ${meta.labelEn} style...`
        );

        const rendered = await renderAiVideoForYouTube({
          prompt: examplePrompt,
          language: exampleLang,
          aspectRatio: exampleAspect,
          durationSec: exampleDuration,
          visualStyle: style,
          onProgress: (_stage, pct) => {
            const totalPct = basePct + Math.round((pct / 100) * (100 / ALL_VISUAL_STYLES.length));
            setProgressPct(Math.min(99, totalPct));
          },
        });

        setStylePreviews((prev) => {
          const old = prev[style];
          if (old?.blobUrl) URL.revokeObjectURL(old.blobUrl);
          return {
            ...prev,
            [style]: { blob: rendered.blob, blobUrl: rendered.blobUrl, promptSignature: sig },
          };
        });
      }

      setProgressPct(100);
      setProgressText(
        language === 'hi'
          ? '✅ तीनों विज़ुअल स्टाइल्स (Cartoon Teacher, Sketchbook, Diagram Pro) तैयार हैं!'
          : '✅ All 3 visual style WebM videos are rendered and ready to preview or publish!'
      );
      notify(
        language === 'hi'
          ? '🎬 एक ही विषय के तीनों विज़ुअल स्टाइल वीडियो प्रीव्यू और डाउनलोड के लिए तैयार हैं!'
          : '🎬 All 3 visual style videos for the same topic are ready for preview & YouTube upload!'
      );
    } catch (err: any) {
      notify(err?.message || 'Failed to render all 3 visual style videos.', 'error');
      setProgressText('');
      setProgressPct(0);
    } finally {
      setRenderBusy(false);
    }
  };

  const handleRenderSingleSlotPreview = async (slot: YouTubeVideoRecord) => {
    if (renderBusy || uploadBusy || batchPublishing || renderingSlotId) return;
    setRenderingSlotId(slot.id);
    setProgressPct(10);
    setProgressText(`Rendering preview for ${slot.scheduledSlotLabel || slot.topic} (${slot.visualStyle || 'cartoon-teacher'})...`);
    try {
      const rendered = await renderAiVideoForYouTube({
        prompt: slot.prompt || slot.title,
        language: slot.language,
        aspectRatio: slot.aspectRatio,
        durationSec: slot.durationSec || 25,
        visualStyle: slot.visualStyle || 'cartoon-teacher',
        onProgress: (_stage, pct) => setProgressPct(pct),
      });
      setSlotPreviews((prev) => {
        const old = prev[slot.id];
        if (old?.blobUrl) URL.revokeObjectURL(old.blobUrl);
        return { ...prev, [slot.id]: { blob: rendered.blob, blobUrl: rendered.blobUrl } };
      });
      setProgressPct(100);
      setProgressText(`✅ Preview ready for ${slot.scheduledSlotLabel || slot.title}`);
    } catch (err: any) {
      notify(err?.message || 'Could not render slot preview.', 'error');
    } finally {
      setRenderingSlotId(null);
    }
  };

  const publishSingleSlotOrRecord = async (record: YouTubeVideoRecord): Promise<YouTubeVideoRecord> => {
    if (!ytToken) {
      throw new Error('Connect your YouTube channel first.');
    }
    const sig = `${examplePrompt.trim()}::${exampleLang}::${exampleAspect}::${exampleDuration}`;
    const styleKey = record.visualStyle || 'cartoon-teacher';
    const cachedStyle = stylePreviewsRef.current[styleKey];
    const cachedSlot = slotPreviewsRef.current[record.id];

    let blobToUpload: Blob | null = null;
    let tempBlobUrl: string | null = null;

    if (cachedSlot?.blob) {
      blobToUpload = cachedSlot.blob;
    } else if (
      cachedStyle?.blob &&
      cachedStyle.promptSignature === sig &&
      record.prompt?.trim() === examplePrompt.trim()
    ) {
      blobToUpload = cachedStyle.blob;
    } else {
      const rendered = await renderAiVideoForYouTube({
        prompt: record.prompt || record.title,
        language: record.language,
        aspectRatio: record.aspectRatio,
        durationSec: record.durationSec || 25,
        visualStyle: styleKey,
        onProgress: (stage, pct) => {
          setProgressText(
            `${record.scheduledSlotLabel || record.topic} [${styleKey}]: ${
              stage === 'storyboard' ? 'Scripting AI lesson...' : `Rendering (${pct}%)...`
            }`
          );
        },
      });
      blobToUpload = rendered.blob;
      tempBlobUrl = rendered.blobUrl;
    }

    setProgressText(`${record.scheduledSlotLabel || record.topic} [${styleKey}]: Uploading to YouTube...`);
    const uploaded = await uploadVideoToYouTube({
      accessToken: ytToken,
      videoBlob: blobToUpload,
      title: record.title,
      description: record.description || buildSeoDescription(record.prompt || record.title),
      tags: record.tags,
      privacyStatus: record.privacyStatus,
    });
    if (tempBlobUrl) {
      URL.revokeObjectURL(tempBlobUrl);
    }

    const updated = await saveYouTubeVideoRecord({
      ...record,
      youtubeVideoId: uploaded.videoId,
      youtubeUrl: uploaded.youtubeUrl,
      shortUrl: uploaded.shortUrl,
      channelId: connectedChannel?.channelId,
      channelTitle: connectedChannel?.title || channelHandle,
      thumbnailUrl: uploaded.thumbnailUrl,
      status: 'published',
      privacyStatus: uploaded.privacyStatus,
      publishedAt: uploaded.publishedAt,
      errorMessage: undefined,
    });
    return updated;
  };

  const handlePublishSingleVideoRecord = async (record: YouTubeVideoRecord) => {
    if (!ytToken) {
      notify(
        language === 'hi'
          ? 'कृपया पहले अपना YouTube चैनल कनेक्ट करें।'
          : 'Please connect your YouTube channel first.',
        'error'
      );
      return;
    }
    if (batchPublishing || uploadBusy) return;
    setBatchPublishing(true);
    try {
      const updated = await publishSingleSlotOrRecord(record);
      setVideos((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
      setProgressText(`✅ Published: ${updated.youtubeUrl}`);
      notify(`✅ Video published to YouTube: ${updated.youtubeUrl}`);
    } catch (err: any) {
      const failed = await saveYouTubeVideoRecord({
        ...record,
        status: 'failed',
        errorMessage: err?.message || 'Upload failed',
      }).catch(() => null);
      if (failed) {
        setVideos((prev) => prev.map((v) => (v.id === failed.id ? failed : v)));
      }
      notify(err?.message || 'Could not publish video to YouTube.', 'error');
    } finally {
      setBatchPublishing(false);
    }
  };

  const handlePublishRemainingDailyBatch = async (overrideMode?: 'same_topic_3_styles' | 'rotate_topics') => {
    if (!ytToken) {
      notify(
        language === 'hi'
          ? 'YouTube पर लाइव पोस्ट करने के लिए ऊपर "Sign in with Google" बटन से अपना @Aarav_IT_Solutions_officials चैनल जोड़ें (या फ्री Preview बटन से बिना OAuth के तीनों स्टाइल देखें)।'
          : 'Click "Sign in with Google" at the top to connect your @Aarav_IT_Solutions_officials YouTube channel before uploading.',
        'error'
      );
      return;
    }
    if (batchPublishing || uploadBusy) return;

    setBatchPublishing(true);
    try {
      const modeToUse = overrideMode || schedule?.rotationMode || 'same_topic_3_styles';
      const prep = await prepareTodayYouTubeSlots({
        mode: modeToUse,
        forceRefreshPending: modeToUse === 'same_topic_3_styles',
        topic: exampleTopic,
        title: exampleTitle,
        prompt: examplePrompt,
        language: exampleLang,
        privacyStatus: examplePrivacy,
        aspectRatio: exampleAspect,
        durationSec: exampleDuration,
      });
      setVideos(prep.videos);
      setSchedule(prep.schedule);

      const pendingSlots = prep.slots.filter((s) => s.status !== 'published');
      if (pendingSlots.length === 0) {
        notify(
          language === 'hi'
            ? `✅ आज (${prep.todayDateKey}) के सभी ${prep.schedule.videosPerDay} दैनिक वीडियो पहले से प्रकाशित हैं!`
            : `✅ All ${prep.schedule.videosPerDay} daily videos for ${prep.todayDateKey} are already published!`
        );
        return;
      }

      let successCount = 0;
      for (let i = 0; i < pendingSlots.length; i++) {
        const slot = pendingSlots[i];
        setProgressPct(Math.round(((i + 0.5) / pendingSlots.length) * 100));
        try {
          const updated = await publishSingleSlotOrRecord(slot);
          setVideos((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
          successCount += 1;
        } catch (slotErr: any) {
          const failed = await saveYouTubeVideoRecord({
            ...slot,
            status: 'failed',
            errorMessage: slotErr?.message || 'Upload error',
          }).catch(() => null);
          if (failed) {
            setVideos((prev) => prev.map((v) => (v.id === failed.id ? failed : v)));
          }
        }
      }

      setProgressPct(100);
      setProgressText(
        language === 'hi'
          ? `✅ दैनिक बैच पूर्ण: ${successCount}/${pendingSlots.length} वीडियो YouTube पर पोस्ट हुए।`
          : `✅ Daily batch complete: ${successCount}/${pendingSlots.length} videos posted to YouTube.`
      );
      notify(
        language === 'hi'
          ? `🎉 ${successCount} दैनिक AI वीडियो YouTube पर प्रकाशित और एडमिन वॉल्ट में सहेजे गए!`
          : `🎉 Published ${successCount} daily AI videos to YouTube & stored links in Admin Console!`
      );
    } catch (err: any) {
      notify(err?.message || 'Batch publish error.', 'error');
    } finally {
      setBatchPublishing(false);
    }
  };

  // Optional auto-publisher when Admin Console stays open + YouTube OAuth token is connected
  useEffect(() => {
    if (!autoPublishWhileOpen || !ytToken || !schedule?.enabled) return;

    const checkAndRunDueSlot = async () => {
      if (autoRunBusyRef.current || batchPublishing || uploadBusy) return;
      const nowIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
      const hhmm = `${String(nowIst.getUTCHours()).padStart(2, '0')}:${String(
        nowIst.getUTCMinutes()
      ).padStart(2, '0')}`;
      const dueSlot = videos.find(
        (v) =>
          v.scheduleDateKey === todayDateKey &&
          v.isAutoDaily &&
          v.status === 'scheduled' &&
          (!v.scheduledSlotLabel || v.scheduledSlotLabel.slice(0, 5) <= hhmm)
      );
      if (!dueSlot) return;

      autoRunBusyRef.current = true;
      try {
        const updated = await publishSingleSlotOrRecord(dueSlot);
        setVideos((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
        notify(`🤖 Auto-posted scheduled slot ${dueSlot.scheduledSlotLabel}: ${updated.youtubeUrl}`);
      } catch (err: any) {
        notify(err?.message || 'Auto-scheduled publish failed.', 'error');
      } finally {
        autoRunBusyRef.current = false;
      }
    };

    void checkAndRunDueSlot();
    const id = setInterval(() => void checkAndRunDueSlot(), 60_000);
    return () => clearInterval(id);
  }, [autoPublishWhileOpen, ytToken, schedule?.enabled, videos, todayDateKey, batchPublishing, uploadBusy]);

  const handleSaveSchedule = async () => {
    if (!schedule) return;
    setSavingSchedule(true);
    try {
      const saved = await saveYouTubeScheduleConfig(schedule);
      setSchedule(saved.schedule);
      setVideos(saved.videos);
      notify(
        language === 'hi'
          ? `✅ दैनिक ${saved.schedule.videosPerDay} वीडियो शेड्यूल सहेजा गया और आज के स्लॉट तैयार किए गए!`
          : `✅ Saved daily ${saved.schedule.videosPerDay}-video automation plan & updated today's queue!`
      );
    } catch (err: any) {
      notify(err?.message || 'Could not save daily schedule.', 'error');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleAddTopicToPool = () => {
    if (!schedule || !newTopicText.trim()) return;
    const item: YouTubeTopicTemplate = {
      id: `topic_${Date.now()}`,
      topic: newTopicCategory,
      titleTemplate: (newTopicTitle.trim() || `${newTopicCategory} 2026 Quick AI Lesson | TET MASTER`).slice(0, 100),
      prompt: newTopicText.trim().slice(0, 500),
      language: 'hi',
    };
    setSchedule({
      ...schedule,
      topicPool: [item, ...schedule.topicPool],
    });
    setNewTopicText('');
    setNewTopicTitle('');
  };

  const handleRemoveTopicFromPool = (topicId: string) => {
    if (!schedule || schedule.topicPool.length <= 1) return;
    setSchedule({
      ...schedule,
      topicPool: schedule.topicPool.filter((t) => t.id !== topicId),
    });
  };

  const handleSyncLiveStats = async () => {
    if (!ytToken) {
      notify(
        language === 'hi'
          ? 'लाइव व्यूज़ और स्टेटस देखने के लिए पहले YouTube से जुड़ें।'
          : 'Connect your YouTube channel above to fetch live views and status.',
        'error'
      );
      return;
    }
    const publishedIds = videos
      .map((v) => v.youtubeVideoId)
      .filter((id): id is string => Boolean(id));
    if (publishedIds.length === 0) return;

    setSyncingStats(true);
    try {
      const statsMap = await fetchYouTubeVideoStatsLive(ytToken, publishedIds);
      const nextVideos: YouTubeVideoRecord[] = [];
      for (const vid of videos) {
        const live = vid.youtubeVideoId ? statsMap[vid.youtubeVideoId] : undefined;
        if (live) {
          const res = await updateYouTubeVideoRecord(vid.id, {
            title: live.title || vid.title,
            description: live.description ?? vid.description,
            tags: live.tags || vid.tags,
            privacyStatus: live.privacyStatus || vid.privacyStatus,
            thumbnailUrl: live.thumbnailUrl || vid.thumbnailUrl,
            viewCount: live.viewCount,
            likeCount: live.likeCount,
            syncToYouTube: false,
          });
          nextVideos.push(res.video);
        } else {
          nextVideos.push(vid);
        }
      }
      setVideos(nextVideos);
      notify(language === 'hi' ? '🔄 YouTube से लाइव आँकड़े अपडेट हो गए!' : '🔄 Synced live stats from YouTube!');
    } catch (err: any) {
      notify(err?.message || 'Failed to sync YouTube stats.', 'error');
    } finally {
      setSyncingStats(false);
    }
  };

  const openEditModal = (vid: YouTubeVideoRecord) => {
    setEditingVideo({ ...vid });
    setEditTagsText((vid.tags || []).join(', '));
    setSyncEditToYouTube(Boolean(ytToken && vid.youtubeVideoId));
  };

  const handleSaveEditedVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVideo) return;
    setSavingEdit(true);
    try {
      const tags = editTagsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await updateYouTubeVideoRecord(editingVideo.id, {
        title: editingVideo.title,
        description: editingVideo.description,
        tags,
        topic: editingVideo.topic,
        privacyStatus: editingVideo.privacyStatus,
        notes: editingVideo.notes,
        youtubeUrl: editingVideo.youtubeUrl,
        syncToYouTube: syncEditToYouTube && Boolean(ytToken && editingVideo.youtubeVideoId),
      });

      setVideos((prev) => prev.map((v) => (v.id === res.video.id ? res.video : v)));
      setEditingVideo(null);
      if (res.youtubeSyncWarning) {
        notify(`Saved locally, but YouTube sync returned notice: ${res.youtubeSyncWarning}`, 'error');
      } else {
        notify(
          res.youtubeSynced
            ? language === 'hi'
              ? '✅ वीडियो लिंक और विवरण Admin Console व YouTube दोनों जगह अपडेट हो गए!'
              : '✅ Updated video details in both Admin Console and live YouTube channel!'
            : language === 'hi'
              ? '✅ वीडियो विवरण Admin Console में अपडेट किया गया।'
              : '✅ Video record updated in Admin Console.'
        );
      }
    } catch (err: any) {
      notify(err?.message || 'Failed to update video record.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSaveManualLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualUrlInput.trim() || !manualTitleInput.trim()) return;
    try {
      const saved = await saveYouTubeVideoRecord({
        youtubeUrl: manualUrlInput.trim(),
        title: manualTitleInput.trim(),
        description: buildSeoDescription(manualTitleInput.trim()),
        topic: manualTopicInput,
        language: 'hi',
        aspectRatio: '16:9',
        status: 'published',
        privacyStatus: manualPrivacyInput,
        createdBy: adminEmail,
        notes: 'Registered manually in Admin Console.',
      });
      setVideos((prev) => [saved, ...prev.filter((v) => v.id !== saved.id)]);
      setShowManualLinkModal(false);
      setManualUrlInput('');
      setManualTitleInput('');
      notify('✅ YouTube video link stored in Admin Console!');
    } catch (err: any) {
      notify(err?.message || 'Invalid YouTube link.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteVideo) return;
    const doomed = confirmDeleteVideo;
    setConfirmDeleteVideo(null);
    try {
      await deleteYouTubeVideoRecord(doomed.id);
      setVideos((prev) => prev.filter((v) => v.id !== doomed.id));
      notify(language === 'hi' ? '🗑️ वीडियो रिकॉर्ड हटाया गया।' : '🗑️ Removed video entry from Admin Vault.');
    } catch (err: any) {
      notify(err?.message || 'Delete failed.', 'error');
    }
  };

  const todaysSlots = useMemo(
    () =>
      videos
        .filter((v) => v.scheduleDateKey === todayDateKey && v.isAutoDaily)
        .sort((a, b) => (a.slotIndex || 0) - (b.slotIndex || 0)),
    [videos, todayDateKey]
  );

  const filteredVideos = useMemo(() => {
    const q = vaultSearch.trim().toLowerCase();
    return videos.filter((v) => {
      if (vaultFilter !== 'all' && v.status !== vaultFilter) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        (v.youtubeUrl || '').toLowerCase().includes(q) ||
        (v.youtubeVideoId || '').toLowerCase().includes(q) ||
        v.topic.toLowerCase().includes(q)
      );
    });
  }, [videos, vaultFilter, vaultSearch]);

  const publishedCount = videos.filter((v) => v.status === 'published').length;

  if (loading && !schedule) {
    return (
      <div className="bg-tm-surface border border-tm-border rounded-2xl p-8 flex items-center justify-center gap-3 text-tm-text-soft">
        <Loader2 className="w-5 h-5 animate-spin text-tm-accent" />
        <span>{language === 'hi' ? 'YouTube AI कंसोल लोड हो रहा है...' : 'Loading YouTube AI Console...'}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. CHANNEL CONNECTION & STATUS HEADER */}
      <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#FF0000]/15 text-[#FF0000] border border-[#FF0000]/30">
                <Youtube className="w-4 h-4" />
                <span>{channelHandle}</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-tm-bg border border-tm-border text-tm-text-soft">
                <Film className="w-3.5 h-3.5 text-tm-accent" />
                <span>{publishedCount} {language === 'hi' ? 'प्रकाशित वीडियो' : 'Published Stored'}</span>
              </span>
            </div>
            <h2 className="text-xl font-black text-tm-text">
              {language === 'hi'
                ? 'YouTube ऑटो AI वीडियो पब्लिशर एवं दैनिक शेड्यूलर (2–3 वीडियो/दिन)'
                : 'YouTube Auto AI Video Publisher & Daily 2–3 Videos Console'}
            </h2>
            <p className="text-xs sm:text-sm text-tm-text-soft max-w-3xl">
              {language === 'hi'
                ? 'अपने चैनल को Google से जोड़ें, पहला उदाहरण AI वीडियो अपलोड करें, रोज़ाना 2–3 वीडियो शेड्यूल चलाएं और सभी YouTube लिंक एडमिन वॉल्ट से जांचें व एडिट करें।'
                : 'Connect your channel with Google, upload your first example AI lesson directly to YouTube, manage your daily 2–3 videos batch schedule, and edit any uploaded video metadata & link right here.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={channelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2.5 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-tm-text font-bold text-xs inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#FF0000]" />
              <span>{language === 'hi' ? 'चैनल खोलें' : 'Open Channel'}</span>
            </a>

            {ytToken && connectedChannel ? (
              <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/35 px-3.5 py-2 rounded-xl">
                {connectedChannel.thumbnailUrl && (
                  <img
                    src={connectedChannel.thumbnailUrl}
                    alt={connectedChannel.title}
                    className="w-7 h-7 rounded-full object-cover border border-emerald-500/40"
                  />
                )}
                <div className="text-xs">
                  <div className="font-extrabold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{connectedChannel.title}</span>
                  </div>
                  <div className="text-[11px] text-tm-text-muted">
                    {connectedChannel.customUrl || connectedChannel.channelId}
                    {typeof connectedChannel.videoCount === 'number'
                      ? ` · ${connectedChannel.videoCount} videos`
                      : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDisconnectYouTube}
                  className="ml-1 p-1.5 rounded-lg text-tm-text-muted hover:text-red-500 hover:bg-red-500/10"
                  title="Disconnect channel session"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleConnectYouTube}
                disabled={connectingOAuth}
                className="gsi-material-button inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-bold text-xs sm:text-sm shadow-sm transition-all disabled:opacity-60"
              >
                {connectingOAuth ? (
                  <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                )}
                <span>
                  {language === 'hi'
                    ? 'YouTube चैनल से Sign in with Google करें'
                    : 'Sign in with Google (Connect YouTube)'}
                </span>
              </button>
            )}
          </div>
        </div>

        {(progressText || renderBusy || uploadBusy || batchPublishing) && (
          <div className="bg-tm-bg border border-tm-accent/40 rounded-xl p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-tm-text">
              <span className="flex items-center gap-2">
                {(renderBusy || uploadBusy || batchPublishing) && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-tm-accent" />
                )}
                <span>{progressText || 'Working...'}</span>
              </span>
              <span className="tabular-nums text-tm-accent">{progressPct}%</span>
            </div>
            <div className="w-full h-2 bg-tm-surface rounded-full overflow-hidden">
              <div
                className="h-full bg-tm-accent transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(4, progressPct))}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* 2. EXAMPLE VIDEO CREATOR & DIRECT YOUTUBE UPLOADER */}
      <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-tm-border pb-3">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-tm-accent inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{language === 'hi' ? 'चरण 1 · पहला उदाहरण AI वीडियो' : 'Step 1 · Post First Example AI Video'}</span>
            </span>
            <h3 className="text-lg font-black text-tm-text">
              {language === 'hi'
                ? 'उदाहरण AI लेसन वीडियो बनाएं और सीधे YouTube पर पोस्ट करें'
                : 'Generate & Upload First Example AI Video to YouTube'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowManualLinkModal(true)}
            className="px-3 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-text inline-flex items-center gap-1.5 self-start"
          >
            <Link2 className="w-3.5 h-3.5 text-tm-accent" />
            <span>{language === 'hi' ? 'मौजूदा YouTube लिंक जोड़ें' : 'Add Existing Video Link'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-tm-text-muted block mb-1">
                  {language === 'hi' ? 'विषय वर्ग (Topic)' : 'Topic Category'}
                </label>
                <select
                  value={exampleTopic}
                  onChange={(e) => setExampleTopic(e.target.value)}
                  className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs font-bold text-tm-text"
                >
                  <option value="UPTET">UPTET</option>
                  <option value="CTET">CTET</option>
                  <option value="SUPER_TET">Super TET</option>
                  <option value="TGT_PGT">UP TGT / PGT</option>
                  <option value="GOVT_JOBS">Govt Jobs & Strategy</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-tm-text-muted block mb-1">
                  {language === 'hi' ? 'भाषा (Language)' : 'Language'}
                </label>
                <select
                  value={exampleLang}
                  onChange={(e) => setExampleLang(e.target.value as 'hi' | 'en')}
                  className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs font-bold text-tm-text"
                >
                  <option value="hi">Hindi (हिन्दी)</option>
                  <option value="en">English</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-tm-text-muted block mb-1">
                  {language === 'hi' ? 'गोपनीयता (Privacy)' : 'YouTube Visibility'}
                </label>
                <select
                  value={examplePrivacy}
                  onChange={(e) => setExamplePrivacy(e.target.value as YouTubePrivacyStatus)}
                  className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs font-bold text-tm-text"
                >
                  <option value="public">Public (सबके लिए)</option>
                  <option value="unlisted">Unlisted (केवल लिंक से)</option>
                  <option value="private">Private (केवल आप)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-tm-text-muted block mb-1">
                {language === 'hi' ? 'YouTube वीडियो शीर्षक (Title)' : 'YouTube Video Title'}
              </label>
              <input
                type="text"
                maxLength={100}
                value={exampleTitle}
                onChange={(e) => setExampleTitle(e.target.value)}
                className="w-full bg-tm-bg border border-tm-border rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold text-tm-text"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-tm-text-muted block mb-1">
                {language === 'hi' ? 'AI वीडियो प्रॉम्प्ट (विषय और प्रश्न)' : 'AI Lesson Prompt'}
              </label>
              <textarea
                rows={3}
                value={examplePrompt}
                onChange={(e) => setExamplePrompt(e.target.value)}
                className="w-full bg-tm-bg border border-tm-border rounded-xl px-3.5 py-2 text-xs text-tm-text"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="text-[11px] font-bold text-tm-text-muted block mb-1">Format</label>
                <select
                  value={exampleAspect}
                  onChange={(e) => setExampleAspect(e.target.value as YouTubeAspectRatio)}
                  className="w-full bg-tm-bg border border-tm-border rounded-xl px-2.5 py-2 text-xs font-bold text-tm-text"
                >
                  <option value="16:9">16:9 Video</option>
                  <option value="9:16">9:16 Shorts</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-tm-text-muted block mb-1">Duration</label>
                <select
                  value={exampleDuration}
                  onChange={(e) => setExampleDuration(Number(e.target.value))}
                  className="w-full bg-tm-bg border border-tm-border rounded-xl px-2.5 py-2 text-xs font-bold text-tm-text"
                >
                  <option value={15}>15 sec</option>
                  <option value={20}>20 sec</option>
                  <option value={30}>30 sec</option>
                  <option value={45}>45 sec</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-tm-text-muted block mb-1">Visual Style</label>
                <select
                  value={exampleStyle}
                  onChange={(e) => setExampleStyle(e.target.value as YouTubeVisualStyle)}
                  className="w-full bg-tm-bg border border-tm-border rounded-xl px-2.5 py-2 text-xs font-bold text-tm-text"
                >
                  <option value="cartoon-teacher">Cartoon Teacher</option>
                  <option value="sketchbook">Sketchbook</option>
                  <option value="diagram-pro">Diagram Pro</option>
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="text-xs font-bold text-tm-text-muted block mb-1">
                {language === 'hi' ? 'YouTube विवरण (वेबसाइट लिंक सहित)' : 'YouTube Description (with Website Link)'}
              </label>
              <textarea
                rows={4}
                value={exampleDescription}
                onChange={(e) => setExampleDescription(e.target.value)}
                className="w-full bg-tm-bg border border-tm-border rounded-xl px-3.5 py-2 text-xs text-tm-text font-mono"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-tm-text-muted block mb-1">
                {language === 'hi' ? 'YouTube टैग्स (कॉमा से अलग)' : 'Tags (comma separated)'}
              </label>
              <input
                type="text"
                value={exampleTagsInput}
                onChange={(e) => setExampleTagsInput(e.target.value)}
                className="w-full bg-tm-bg border border-tm-border rounded-xl px-3.5 py-2 text-xs text-tm-text"
              />
            </div>

            {previewBlobUrl && (
              <div className="bg-black rounded-xl overflow-hidden border border-tm-border">
                <video
                  src={previewBlobUrl}
                  controls
                  className="w-full max-h-52 object-contain mx-auto"
                />
                <div className="bg-tm-bg px-3 py-2 flex items-center justify-between text-xs border-t border-tm-border">
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {language === 'hi' ? 'प्रीव्यू वीडियो तैयार' : 'Rendered WebM Preview Ready'}
                  </span>
                  <a
                    href={previewBlobUrl}
                    download="tet-master-ai-example.webm"
                    className="font-bold text-tm-accent hover:underline inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download WebM</span>
                  </a>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handlePreviewExampleVideo}
                disabled={renderBusy || uploadBusy || batchPublishing}
                className="px-4 py-2.5 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-tm-text font-bold text-xs sm:text-sm inline-flex items-center gap-2 disabled:opacity-60"
              >
                {renderBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 text-tm-accent" />}
                <span>{language === 'hi' ? 'चयनित स्टाइल प्रीव्यू करें' : 'Render Single Style Preview'}</span>
              </button>

              <button
                type="button"
                onClick={handleGenerateAndPreviewThreeStyles}
                disabled={renderBusy || uploadBusy || batchPublishing}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 shadow-sm disabled:opacity-60"
              >
                {renderBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>
                  {language === 'hi'
                    ? 'फ्री: एक विषय × 3 स्टाइल बनाएं व देखें'
                    : 'Free: Render & Preview All 3 Styles'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleGenerateAndUploadExample}
                disabled={renderBusy || uploadBusy || batchPublishing}
                className="px-4 py-2.5 rounded-xl bg-[#FF0000] hover:bg-red-500 text-white font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 shadow-sm disabled:opacity-60"
              >
                {uploadBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UploadCloud className="w-4 h-4" />
                )}
                <span>
                  {language === 'hi'
                    ? 'उदाहरण वीडियो YouTube पर पोस्ट करें'
                    : 'Post Single Example to YouTube'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* 3-Visual-Style Batch Preview & Download Strip */}
        {Object.keys(stylePreviews).length > 0 && (
          <div className="bg-tm-bg border border-emerald-500/35 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {language === 'hi'
                    ? 'एक ही विषय पर 3 विज़ुअल स्टाइल वीडियो प्रीव्यू एवं डाउनलोड (निःशुल्क WebM)'
                    : 'Same Topic × 3 Visual Styles Preview & Free WebM Downloads'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void handlePublishRemainingDailyBatch('same_topic_3_styles')}
                disabled={batchPublishing || uploadBusy}
                className="px-3.5 py-1.5 rounded-xl bg-[#FF0000] hover:bg-red-500 text-white font-extrabold text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>
                  {language === 'hi' ? 'तीनों स्टाइल YouTube पर पोस्ट करें' : 'Post All 3 Visual Styles to YouTube'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {ALL_VISUAL_STYLES.map((style) => {
                const item = stylePreviews[style];
                const meta = VISUAL_STYLE_META[style];
                return (
                  <div key={style} className="bg-tm-surface border border-tm-border rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${meta.badgeClass}`}>
                        {language === 'hi' ? meta.labelHi : meta.labelEn}
                      </span>
                      {item && (
                        <a
                          href={item.blobUrl}
                          download={`tet-master-${style}.webm`}
                          className="text-[11px] font-bold text-tm-accent hover:underline inline-flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" />
                          <span>WebM</span>
                        </a>
                      )}
                    </div>
                    {item ? (
                      <video src={item.blobUrl} controls className="w-full h-36 rounded-lg bg-black object-contain" />
                    ) : (
                      <div className="h-36 rounded-lg bg-tm-bg border border-dashed border-tm-border flex items-center justify-center text-[11px] text-tm-text-muted text-center px-3">
                        {meta.descEn}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 3. DAILY 2-3 VIDEOS AUTOMATION SCHEDULER */}
      {schedule && (
        <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-tm-border pb-4">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-tm-accent inline-flex items-center gap-1">
                <CalendarClock className="w-3.5 h-3.5" />
                <span>
                  {language === 'hi'
                    ? 'चरण 2 · दैनिक 2–3 वीडियो ऑटोमेशन प्लान'
                    : 'Step 2 · Daily 2–3 Videos Automation Scheduler'}
                </span>
              </span>
              <h3 className="text-lg font-black text-tm-text">
                {language === 'hi'
                  ? `दैनिक ऑटो कतार (${todayDateKey}) — प्रतिदिन ${schedule.videosPerDay} वीडियो`
                  : `Daily Automated Batch (${todayDateKey}) — ${schedule.videosPerDay} Videos / Day`}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveSchedule}
                disabled={savingSchedule}
                className="px-3.5 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-tm-text font-bold text-xs inline-flex items-center gap-1.5"
              >
                {savingSchedule ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5 text-tm-accent" />}
                <span>{language === 'hi' ? 'शेड्यूल सेव करें' : 'Save Daily Plan'}</span>
              </button>

              <button
                type="button"
                onClick={handlePrepareThreeStylesSameTopic}
                disabled={preparingThreeStyles || batchPublishing || uploadBusy}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs inline-flex items-center gap-1.5 shadow-sm disabled:opacity-60"
              >
                {preparingThreeStyles ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>
                  {language === 'hi' ? 'आज: एक विषय × 3 स्टाइल स्लॉट तैयार करें' : 'Prepare Today: Same Topic × 3 Styles'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handlePublishRemainingDailyBatch()}
                disabled={batchPublishing || uploadBusy}
                className="px-4 py-2 rounded-xl bg-[#FF0000] hover:bg-red-500 text-white font-extrabold text-xs inline-flex items-center gap-1.5 shadow-sm disabled:opacity-60"
              >
                {batchPublishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Video className="w-3.5 h-3.5" />}
                <span>
                  {language === 'hi'
                    ? `आज के ${schedule.videosPerDay} वीडियो (3 स्टाइल) YouTube पर डालें`
                    : `Post All ${schedule.videosPerDay} Styles to YouTube`}
                </span>
              </button>
            </div>
          </div>

          {!ytToken && (
            <div className="bg-amber-500/10 border border-amber-500/35 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="text-amber-800 dark:text-amber-200 font-semibold">
                {language === 'hi'
                  ? 'लाइव YouTube अपलोड करने के लिए कृपया @Aarav_IT_Solutions_officials चैनल से जुड़ें। आप बिना जुड़े भी ऊपर "फ्री: एक विषय × 3 स्टाइल" से तीनों वीडियो बना और डाउनलोड कर सकते हैं।'
                  : 'Connect your @Aarav_IT_Solutions_officials YouTube channel to push uploads live. (Free preview & WebM downloads for all 3 styles already work without OAuth.)'}
              </div>
              <button
                type="button"
                onClick={handleConnectYouTube}
                disabled={connectingOAuth}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shrink-0 inline-flex items-center gap-1.5"
              >
                <Youtube className="w-3.5 h-3.5" />
                <span>{language === 'hi' ? 'YouTube जोड़ें' : 'Connect YouTube Now'}</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3.5">
            <label className="bg-tm-bg border border-tm-border rounded-xl p-3 flex items-center justify-between cursor-pointer">
              <span className="text-xs font-bold text-tm-text">
                {language === 'hi' ? 'दैनिक शेड्यूल चालू' : 'Daily Queue Active'}
              </span>
              <input
                type="checkbox"
                checked={schedule.enabled}
                onChange={(e) => setSchedule({ ...schedule, enabled: e.target.checked })}
                className="w-4 h-4 accent-tm-accent"
              />
            </label>

            <div className="bg-tm-bg border border-tm-border rounded-xl p-3">
              <label className="text-[11px] font-bold text-tm-text-muted block mb-1">
                {language === 'hi' ? 'प्रतिदिन वीडियो संख्या' : 'Videos Per Day'}
              </label>
              <select
                value={schedule.videosPerDay}
                onChange={(e) =>
                  setSchedule({ ...schedule, videosPerDay: Number(e.target.value) === 2 ? 2 : 3 })
                }
                className="w-full bg-tm-surface border border-tm-border rounded-lg px-2.5 py-1.5 text-xs font-bold text-tm-text"
              >
                <option value={2}>2 Videos / Day</option>
                <option value={3}>3 Videos / Day</option>
              </select>
            </div>

            <div className="bg-tm-bg border border-tm-border rounded-xl p-3">
              <label className="text-[11px] font-bold text-tm-text-muted block mb-1">
                {language === 'hi' ? 'बैच मोड (3 स्टाइल / विषय)' : 'Batch Visual Mode'}
              </label>
              <select
                value={schedule.rotationMode || 'same_topic_3_styles'}
                onChange={(e) =>
                  setSchedule({
                    ...schedule,
                    rotationMode: e.target.value as 'same_topic_3_styles' | 'rotate_topics',
                  })
                }
                className="w-full bg-tm-surface border border-tm-border rounded-lg px-2.5 py-1.5 text-xs font-bold text-tm-text"
              >
                <option value="same_topic_3_styles">Same Topic × 3 Styles</option>
                <option value="rotate_topics">Rotate Topics Pool</option>
              </select>
            </div>

            <div className="bg-tm-bg border border-tm-border rounded-xl p-3">
              <label className="text-[11px] font-bold text-tm-text-muted block mb-1">
                {language === 'hi' ? 'डिफ़ॉल्ट भाषा व आकार' : 'Language & Format'}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={schedule.defaultLanguage}
                  onChange={(e) =>
                    setSchedule({
                      ...schedule,
                      defaultLanguage: e.target.value as 'hi' | 'en' | 'alternating',
                    })
                  }
                  className="bg-tm-surface border border-tm-border rounded-lg px-2 py-1 text-[11px] font-bold text-tm-text"
                >
                  <option value="alternating">Hi + En Mix</option>
                  <option value="hi">Hindi</option>
                  <option value="en">English</option>
                </select>
                <select
                  value={schedule.defaultAspectRatio}
                  onChange={(e) =>
                    setSchedule({
                      ...schedule,
                      defaultAspectRatio: e.target.value as YouTubeAspectRatio,
                    })
                  }
                  className="bg-tm-surface border border-tm-border rounded-lg px-2 py-1 text-[11px] font-bold text-tm-text"
                >
                  <option value="16:9">16:9</option>
                  <option value="9:16">9:16 Shorts</option>
                </select>
              </div>
            </div>

            <label className="bg-tm-bg border border-tm-border rounded-xl p-3 flex items-center justify-between gap-2 cursor-pointer">
              <div>
                <span className="text-xs font-bold text-tm-text block">
                  {language === 'hi' ? 'कंसोल खुले रहने पर ऑटो-पोस्ट' : 'Auto-Post While Open'}
                </span>
                <span className="text-[10px] text-tm-text-muted">
                  {ytToken ? 'Checks IST slots every 60s' : 'Connect YouTube first'}
                </span>
              </div>
              <input
                type="checkbox"
                checked={autoPublishWhileOpen}
                disabled={!ytToken}
                onChange={(e) => setAutoPublishWhileOpen(e.target.checked)}
                className="w-4 h-4 accent-tm-accent"
              />
            </label>
          </div>

          {/* Today's 2-3 Daily Queue Slots */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-tm-text-muted">
              {language === 'hi' ? `आज के निर्धारित वीडियो स्लॉट (${todayDateKey})` : `Today's Scheduled Video Slots (${todayDateKey})`}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {todaysSlots.map((slot) => {
                const slotStyle = slot.visualStyle || 'cartoon-teacher';
                const styleMeta = VISUAL_STYLE_META[slotStyle];
                const slotPreview = slotPreviews[slot.id];
                return (
                  <div
                    key={slot.id}
                    className="bg-tm-bg border border-tm-border rounded-xl p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] font-extrabold text-tm-accent">
                          Slot #{slot.slotIndex} · {slot.scheduledSlotLabel}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            slot.status === 'published'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : slot.status === 'failed'
                                ? 'bg-red-500/15 text-red-600'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {slot.status === 'published' ? 'Published' : slot.status === 'failed' ? 'Retry Needed' : 'Ready in Queue'}
                        </span>
                      </div>
                      <div>
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-extrabold ${styleMeta.badgeClass}`}>
                          {language === 'hi' ? styleMeta.labelHi : styleMeta.labelEn}
                        </span>
                      </div>
                      <p className="text-xs font-extrabold text-tm-text line-clamp-2">{slot.title}</p>
                      <p className="text-[11px] text-tm-text-soft line-clamp-2">{slot.prompt}</p>
                      {slotPreview && (
                        <div className="pt-1 space-y-1">
                          <video src={slotPreview.blobUrl} controls className="w-full h-28 rounded-lg bg-black object-contain" />
                          <a
                            href={slotPreview.blobUrl}
                            download={`slot-${slot.slotIndex || 1}-${slotStyle}.webm`}
                            className="text-[11px] font-bold text-tm-accent hover:underline inline-flex items-center gap-1"
                          >
                            <Download className="w-3 h-3" />
                            <span>Download WebM</span>
                          </a>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-tm-border/60 flex-wrap">
                      {slot.youtubeUrl ? (
                        <a
                          href={slot.youtubeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-bold text-[#FF0000] hover:underline inline-flex items-center gap-1"
                        >
                          <span>Watch Live</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handlePublishSingleVideoRecord(slot)}
                          disabled={batchPublishing || uploadBusy}
                          className="text-xs font-bold text-tm-accent hover:underline inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <UploadCloud className="w-3.5 h-3.5" />
                          <span>{language === 'hi' ? 'अभी पोस्ट करें' : 'Publish Slot Now'}</span>
                        </button>
                      )}

                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => void handleRenderSingleSlotPreview(slot)}
                          disabled={renderingSlotId === slot.id || renderBusy || batchPublishing}
                          className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          {renderingSlotId === slot.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Play className="w-3 h-3" />
                          )}
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(slot)}
                          className="text-xs font-bold text-tm-text-soft hover:text-tm-text inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Topic Rotation Pool */}
          <div className="bg-tm-bg border border-tm-border rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-tm-text">
                {language === 'hi'
                  ? `दैनिक AI विषय रोटेशन पूल (${schedule.topicPool.length} विषय)`
                  : `Daily AI Topic Rotation Pool (${schedule.topicPool.length} Topics)`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <select
                value={newTopicCategory}
                onChange={(e) => setNewTopicCategory(e.target.value)}
                className="sm:col-span-2 bg-tm-surface border border-tm-border rounded-lg px-2.5 py-2 text-xs font-bold text-tm-text"
              >
                <option value="UPTET">UPTET</option>
                <option value="CTET">CTET</option>
                <option value="SUPER_TET">Super TET</option>
                <option value="TGT_PGT">TGT/PGT</option>
                <option value="GOVT_JOBS">Govt Jobs</option>
              </select>
              <input
                type="text"
                value={newTopicTitle}
                onChange={(e) => setNewTopicTitle(e.target.value)}
                placeholder="Video Title Template..."
                className="sm:col-span-4 bg-tm-surface border border-tm-border rounded-lg px-3 py-2 text-xs text-tm-text"
              />
              <input
                type="text"
                value={newTopicText}
                onChange={(e) => setNewTopicText(e.target.value)}
                placeholder="AI lesson prompt for daily batch..."
                className="sm:col-span-4 bg-tm-surface border border-tm-border rounded-lg px-3 py-2 text-xs text-tm-text"
              />
              <button
                type="button"
                onClick={handleAddTopicToPool}
                className="sm:col-span-2 px-3 py-2 rounded-lg bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-bold text-xs inline-flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Topic</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {schedule.topicPool.map((item) => (
                <div
                  key={item.id}
                  className="bg-tm-surface border border-tm-border rounded-lg px-2.5 py-1.5 text-[11px] flex items-center gap-2 max-w-full"
                >
                  <span className="font-extrabold text-tm-accent">{item.topic}</span>
                  <span className="text-tm-text truncate max-w-[220px]">{item.titleTemplate}</span>
                  {schedule.topicPool.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveTopicFromPool(item.id)}
                      className="text-tm-text-muted hover:text-red-500"
                      title="Remove topic"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. STORED YOUTUBE VIDEO LINKS VAULT (CHECK, PREVIEW, EDIT & UPDATE) */}
      <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-tm-border pb-4">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-tm-accent">
              {language === 'hi' ? 'चरण 3 · सहेजे गए YouTube वीडियो लिंक वॉल्ट' : 'Step 3 · Stored Video Links Vault'}
            </span>
            <h3 className="text-lg font-black text-tm-text">
              {language === 'hi'
                ? 'सभी अपलोड और शेड्यूल्ड वीडियो देखें, जांचें, एडिट व अपडेट करें'
                : 'Check, View, Edit & Update Published YouTube Videos'}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSyncLiveStats}
              disabled={syncingStats}
              className="px-3 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-text inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-tm-accent ${syncingStats ? 'animate-spin' : ''}`} />
              <span>{language === 'hi' ? 'YouTube आँकड़े सिंक करें' : 'Sync Live Stats'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'published', 'scheduled', 'failed'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setVaultFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                  vaultFilter === tab
                    ? 'bg-tm-accent text-tm-accent-fg border-tm-accent'
                    : 'bg-tm-bg text-tm-text-soft border-tm-border hover:text-tm-text'
                }`}
              >
                {tab === 'all'
                  ? `All (${videos.length})`
                  : tab === 'published'
                    ? `Published (${publishedCount})`
                    : tab === 'scheduled'
                      ? `Scheduled (${videos.filter((v) => v.status === 'scheduled').length})`
                      : `Failed (${videos.filter((v) => v.status === 'failed').length})`}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={vaultSearch}
            onChange={(e) => setVaultSearch(e.target.value)}
            placeholder={language === 'hi' ? 'शीर्षक या लिंक खोजें...' : 'Search by title, URL, or topic...'}
            className="bg-tm-bg border border-tm-border rounded-xl px-3.5 py-2 text-xs text-tm-text w-full sm:w-64"
          />
        </div>

        {filteredVideos.length === 0 ? (
          <div className="bg-tm-bg border border-tm-border rounded-2xl p-8 text-center text-xs sm:text-sm text-tm-text-soft">
            {language === 'hi'
              ? 'अभी इस फ़िल्टर में कोई वीडियो नहीं है। ऊपर पहला उदाहरण वीडियो पोस्ट करें या दैनिक स्लॉट चलाएं।'
              : 'No videos match this filter yet. Post your first example video or run today’s daily slots above.'}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredVideos.map((vid) => (
              <div
                key={vid.id}
                className="bg-tm-bg border border-tm-border rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div className="w-28 h-16 rounded-xl bg-slate-900 border border-tm-border overflow-hidden shrink-0 flex items-center justify-center">
                    {vid.thumbnailUrl ? (
                      <img
                        src={vid.thumbnailUrl}
                        alt={vid.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Youtube className="w-6 h-6 text-rose-500/80" />
                    )}
                  </div>

                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          vid.status === 'published'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : vid.status === 'failed'
                              ? 'bg-red-500/15 text-red-600'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {vid.status.toUpperCase()}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-tm-surface border border-tm-border text-tm-text-soft">
                        {vid.topic} · {vid.language.toUpperCase()} · {vid.aspectRatio}
                      </span>
                      {vid.visualStyle && VISUAL_STYLE_META[vid.visualStyle] && (
                        <span className={`px-2 py-0.5 rounded-full ${VISUAL_STYLE_META[vid.visualStyle].badgeClass}`}>
                          {language === 'hi'
                            ? VISUAL_STYLE_META[vid.visualStyle].labelHi
                            : VISUAL_STYLE_META[vid.visualStyle].labelEn}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full bg-tm-surface border border-tm-border text-tm-text-soft">
                        {vid.privacyStatus}
                      </span>
                      {vid.isExampleVideo && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-700 dark:text-amber-300">
                          Example Video
                        </span>
                      )}
                      {vid.scheduledSlotLabel && (
                        <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300">
                          {vid.scheduleDateKey} · {vid.scheduledSlotLabel}
                        </span>
                      )}
                    </div>

                    <h4 className="text-sm font-extrabold text-tm-text truncate">{vid.title}</h4>

                    {vid.youtubeUrl ? (
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <a
                          href={vid.youtubeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-[#FF0000] hover:underline truncate max-w-md inline-flex items-center gap-1"
                        >
                          <span>{vid.youtubeUrl}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(vid.youtubeUrl || '').catch(() => {});
                            notify('Copied YouTube link!');
                          }}
                          className="px-2 py-0.5 rounded-md bg-tm-surface border border-tm-border text-[11px] font-bold text-tm-text-soft hover:text-tm-text inline-flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-tm-text-muted truncate">{vid.prompt}</p>
                    )}

                    {(typeof vid.viewCount === 'number' || typeof vid.likeCount === 'number' || vid.errorMessage) && (
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-tm-text-soft pt-0.5">
                        {typeof vid.viewCount === 'number' && (
                          <span className="inline-flex items-center gap-1">
                            <Eye className="w-3 h-3 text-tm-accent" />
                            {vid.viewCount} views
                          </span>
                        )}
                        {typeof vid.likeCount === 'number' && (
                          <span className="inline-flex items-center gap-1">
                            <ThumbsUp className="w-3 h-3 text-emerald-500" />
                            {vid.likeCount} likes
                          </span>
                        )}
                        {vid.errorMessage && (
                          <span className="text-red-500 truncate max-w-md">{vid.errorMessage}</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {vid.status !== 'published' && (
                    <button
                      type="button"
                      onClick={() => handlePublishSingleVideoRecord(vid)}
                      disabled={batchPublishing || uploadBusy}
                      className="px-3 py-1.5 rounded-xl bg-[#FF0000] hover:bg-red-500 text-white font-bold text-xs inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>Publish Now</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openEditModal(vid)}
                    className="px-3 py-1.5 rounded-xl bg-tm-surface hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-text inline-flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-tm-accent" />
                    <span>{language === 'hi' ? 'एडिट / अपडेट' : 'Edit & Update'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmDeleteVideo(vid)}
                    className="p-2 rounded-xl bg-tm-surface hover:bg-red-500/10 border border-tm-border text-tm-text-muted hover:text-red-500"
                    title="Delete record"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* EDIT & UPDATE VIDEO MODAL */}
      {editingVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm p-4 flex items-center justify-center overflow-y-auto"
          onClick={() => setEditingVideo(null)}
        >
          <form
            onSubmit={handleSaveEditedVideo}
            onClick={(e) => e.stopPropagation()}
            className="bg-tm-surface border-2 border-tm-accent rounded-3xl max-w-xl w-full p-6 space-y-4 shadow-2xl my-auto max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-tm-border pb-3">
              <h3 className="text-lg font-black text-tm-text">
                {language === 'hi' ? 'YouTube वीडियो विवरण एडिट और अपडेट करें' : 'Edit & Update YouTube Video'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingVideo(null)}
                className="p-1.5 rounded-lg bg-tm-bg border border-tm-border text-tm-text-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-tm-text-muted block mb-1">Video Title</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={editingVideo.title}
                  onChange={(e) => setEditingVideo({ ...editingVideo, title: e.target.value })}
                  className="w-full bg-tm-bg border border-tm-border rounded-xl px-3.5 py-2 text-sm font-bold text-tm-text"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-tm-text-muted block mb-1">Topic Category</label>
                  <input
                    type="text"
                    required
                    value={editingVideo.topic}
                    onChange={(e) => setEditingVideo({ ...editingVideo, topic: e.target.value })}
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs font-bold text-tm-text"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-tm-text-muted block mb-1">Privacy Status</label>
                  <select
                    value={editingVideo.privacyStatus}
                    onChange={(e) =>
                      setEditingVideo({
                        ...editingVideo,
                        privacyStatus: e.target.value as YouTubePrivacyStatus,
                      })
                    }
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs font-bold text-tm-text"
                  >
                    <option value="public">Public</option>
                    <option value="unlisted">Unlisted</option>
                    <option value="private">Private</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-tm-text-muted block mb-1">YouTube URL</label>
                <input
                  type="url"
                  value={editingVideo.youtubeUrl || ''}
                  onChange={(e) => setEditingVideo({ ...editingVideo, youtubeUrl: e.target.value })}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full bg-tm-bg border border-tm-border rounded-xl px-3.5 py-2 text-xs font-mono text-tm-text"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-tm-text-muted block mb-1">Description</label>
                <textarea
                  rows={4}
                  value={editingVideo.description}
                  onChange={(e) => setEditingVideo({ ...editingVideo, description: e.target.value })}
                  className="w-full bg-tm-bg border border-tm-border rounded-xl px-3.5 py-2 text-xs text-tm-text font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-tm-text-muted block mb-1">Tags (comma separated)</label>
                <input
                  type="text"
                  value={editTagsText}
                  onChange={(e) => setEditTagsText(e.target.value)}
                  className="w-full bg-tm-bg border border-tm-border rounded-xl px-3.5 py-2 text-xs text-tm-text"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-tm-text-muted block mb-1">Admin Notes</label>
                <input
                  type="text"
                  value={editingVideo.notes || ''}
                  onChange={(e) => setEditingVideo({ ...editingVideo, notes: e.target.value })}
                  className="w-full bg-tm-bg border border-tm-border rounded-xl px-3.5 py-2 text-xs text-tm-text"
                />
              </div>

              {editingVideo.youtubeVideoId && (
                <label className="bg-tm-bg border border-tm-border rounded-xl p-3 flex items-center justify-between text-xs cursor-pointer">
                  <span className="font-bold text-tm-text">
                    {ytToken
                      ? language === 'hi'
                        ? 'सीधे YouTube चैनल पर भी टाइटल/विवरण अपडेट करें'
                        : 'Push title, description, tags & privacy update live to YouTube'
                      : language === 'hi'
                        ? 'YouTube पर लाइव अपडेट के लिए चैनल कनेक्ट करें'
                        : 'Connect YouTube channel to push live changes'}
                  </span>
                  <input
                    type="checkbox"
                    disabled={!ytToken}
                    checked={Boolean(ytToken && syncEditToYouTube)}
                    onChange={(e) => setSyncEditToYouTube(e.target.checked)}
                    className="w-4 h-4 accent-tm-accent"
                  />
                </label>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingVideo(null)}
                className="px-4 py-2 rounded-xl bg-tm-bg border border-tm-border text-xs font-bold text-tm-text-soft"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-5 py-2 rounded-xl bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-black text-xs inline-flex items-center gap-1.5"
              >
                {savingEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{language === 'hi' ? 'बदलाव सहेजें' : 'Save & Update'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADD EXISTING YOUTUBE LINK MODAL */}
      {showManualLinkModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm p-4 flex items-center justify-center"
          onClick={() => setShowManualLinkModal(false)}
        >
          <form
            onSubmit={handleSaveManualLink}
            onClick={(e) => e.stopPropagation()}
            className="bg-tm-surface border-2 border-tm-accent rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-tm-border pb-3">
              <h3 className="text-base font-black text-tm-text">
                {language === 'hi' ? 'मौजूदा YouTube वीडियो लिंक सहेजें' : 'Store Existing YouTube Video Link'}
              </h3>
              <button
                type="button"
                onClick={() => setShowManualLinkModal(false)}
                className="p-1.5 rounded-lg bg-tm-bg border border-tm-border text-tm-text-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="url"
                required
                value={manualUrlInput}
                onChange={(e) => setManualUrlInput(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full bg-tm-bg border border-tm-border rounded-xl px-3.5 py-2 text-xs font-mono text-tm-text"
              />
              <input
                type="text"
                required
                value={manualTitleInput}
                onChange={(e) => setManualTitleInput(e.target.value)}
                placeholder="Video Title"
                className="w-full bg-tm-bg border border-tm-border rounded-xl px-3.5 py-2 text-xs font-bold text-tm-text"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={manualTopicInput}
                  onChange={(e) => setManualTopicInput(e.target.value)}
                  className="bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs font-bold text-tm-text"
                >
                  <option value="UPTET">UPTET</option>
                  <option value="CTET">CTET</option>
                  <option value="SUPER_TET">Super TET</option>
                  <option value="TGT_PGT">TGT/PGT</option>
                  <option value="GOVT_JOBS">Govt Jobs</option>
                </select>
                <select
                  value={manualPrivacyInput}
                  onChange={(e) => setManualPrivacyInput(e.target.value as YouTubePrivacyStatus)}
                  className="bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs font-bold text-tm-text"
                >
                  <option value="public">Public</option>
                  <option value="unlisted">Unlisted</option>
                  <option value="private">Private</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowManualLinkModal(false)}
                className="px-4 py-2 rounded-xl bg-tm-bg border border-tm-border text-xs font-bold text-tm-text-soft"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-tm-accent text-tm-accent-fg text-xs font-black"
              >
                Save Link
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CONFIRM DELETE MODAL */}
      {confirmDeleteVideo && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm p-4 flex items-center justify-center"
          onClick={() => setConfirmDeleteVideo(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-tm-surface border-2 border-red-500 rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-2 text-red-500">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h4 className="font-black text-base text-tm-text">Remove Video Entry?</h4>
            </div>
            <p className="text-xs text-tm-text-soft">
              Remove &ldquo;{confirmDeleteVideo.title}&rdquo; from your Admin Console vault? (The video on YouTube itself is not deleted.)
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteVideo(null)}
                className="py-2 rounded-xl bg-tm-bg border border-tm-border text-xs font-bold text-tm-text-soft"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="py-2 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-black text-white"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
