import { useRef, useState } from "react";
import { Palette, Plus, Trash2, Upload } from "lucide-react";
import toast from "react-hot-toast";
import Card from "../ui/Card";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import { Input } from "../ui/Input";
import UpgradeFeatureGate from "../shared/UpgradeFeatureGate";
import { useAuth } from "../../context/authStore";
import { saveBrandKit, saveBrandKits } from "../../services/auth.service";
import { normalizeApiError } from "../../utils/errorNormalizer";
import { FEATURE_KEYS, hasFeature } from "../../utils/entitlements";

const BRAND_FONTS = [
  "Inter, system-ui, sans-serif",
  "Impact, Haettenschweiler, 'Arial Narrow Bold', sans-serif",
  "Georgia, serif",
  "'Courier New', monospace",
];

const BrandKitPanel = ({ onOpenEditor }) => {
  const { user, updateUser } = useAuth();
  const canUseBrandKit = hasFeature(user, FEATURE_KEYS.BRAND_KIT);
  const canUseMultiKits = hasFeature(user, FEATURE_KEYS.MULTIPLE_BRAND_KITS);

  const storedKits =
    Array.isArray(user?.brandKits) && user.brandKits.length > 0
      ? user.brandKits
      : [
          {
            id: "kit_1",
            channelName: user?.brandKit?.channelName || user?.name || "",
            tagline: user?.brandKit?.tagline || "",
            primaryColor: user?.brandKit?.primaryColor || "#18181b",
            accentColor: user?.brandKit?.accentColor || "#38bdf8",
            textColor: user?.brandKit?.textColor || "#ffffff",
            fontFamily: user?.brandKit?.fontFamily || BRAND_FONTS[0],
            logoDataUrl: user?.brandKit?.logoDataUrl || "",
          },
        ];

  const [kits, setKits] = useState(storedKits);
  const [activeKitIdx, setActiveKitIdx] = useState(0);

  const initialKit = kits[activeKitIdx] || storedKits[0] || {};

  const [channelName, setChannelName] = useState(initialKit.channelName || "");
  const [tagline, setTagline] = useState(initialKit.tagline || "");
  const [primaryColor, setPrimaryColor] = useState(
    initialKit.primaryColor || "#18181b"
  );
  const [accentColor, setAccentColor] = useState(
    initialKit.accentColor || "#38bdf8"
  );
  const [textColor, setTextColor] = useState(
    initialKit.textColor || "#ffffff"
  );
  const [fontFamily, setFontFamily] = useState(
    initialKit.fontFamily || BRAND_FONTS[0]
  );
  const [logoDataUrl, setLogoDataUrl] = useState(
    initialKit.logoDataUrl || ""
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const logoInputRef = useRef(null);

  const selectKitSlot = (idx) => {
    const target = kits[idx];
    if (!target) return;
    setActiveKitIdx(idx);
    setChannelName(target.channelName || "");
    setTagline(target.tagline || "");
    setPrimaryColor(target.primaryColor || "#18181b");
    setAccentColor(target.accentColor || "#38bdf8");
    setTextColor(target.textColor || "#ffffff");
    setFontFamily(target.fontFamily || BRAND_FONTS[0]);
    setLogoDataUrl(target.logoDataUrl || "");
  };

  const handleAddNewKit = () => {
    if (!canUseMultiKits || kits.length >= 5) return;
    const newKit = {
      id: `kit_${Date.now()}`,
      channelName: `Channel ${kits.length + 1}`,
      tagline: "",
      primaryColor: "#18181b",
      accentColor: "#38bdf8",
      textColor: "#ffffff",
      fontFamily: BRAND_FONTS[0],
      logoDataUrl: "",
    };
    const next = [...kits, newKit];
    setKits(next);
    setActiveKitIdx(next.length - 1);
    setChannelName(newKit.channelName);
    setTagline(newKit.tagline);
    setPrimaryColor(newKit.primaryColor);
    setAccentColor(newKit.accentColor);
    setTextColor(newKit.textColor);
    setFontFamily(newKit.fontFamily);
    setLogoDataUrl("");
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      toast.error("Please select a PNG, JPEG, or WebP logo file.");
      return;
    }
    if (file.size > 250_000) {
      toast.error("Logo file must be smaller than 250KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving || !canUseBrandKit) return;

    const currentPayload = {
      id: kits[activeKitIdx]?.id || "kit_1",
      channelName: channelName.trim(),
      tagline: tagline.trim(),
      primaryColor,
      accentColor,
      textColor,
      fontFamily,
      logoDataUrl,
    };

    try {
      setSaving(true);
      setErrorMsg("");
      if (canUseMultiKits) {
        const nextKits = kits.map((k, idx) =>
          idx === activeKitIdx ? currentPayload : k
        );
        const res = await saveBrandKits(nextKits);
        setKits(nextKits);
        if (res?.user) updateUser(res.user);
        toast.success("Channel brand kits saved.");
      } else {
        const res = await saveBrandKit(currentPayload);
        if (res?.user) updateUser(res.user);
        toast.success("Brand kit saved to your account.");
      }
    } catch (err) {
      const normalized = normalizeApiError(err, "Failed to save brand kit.");
      setErrorMsg(normalized.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {!canUseBrandKit && (
        <UpgradeFeatureGate featureKey={FEATURE_KEYS.BRAND_KIT} />
      )}

      {canUseBrandKit && !canUseMultiKits && (
        <UpgradeFeatureGate featureKey={FEATURE_KEYS.MULTIPLE_BRAND_KITS} compact />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface-subtle text-foreground">
                <Palette size={17} strokeWidth={1.75} aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Channel Brand Kit
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Save channel colors, fonts, and watermark logo for one-click editor application.
                </p>
              </div>
            </div>
            {canUseMultiKits && <Badge variant="info">Pro · {kits.length}/5 Kits</Badge>}
          </div>

          {canUseMultiKits && (
            <div className="mt-4 flex flex-wrap items-center gap-1.5 border-b border-border pb-3">
              {kits.map((k, idx) => (
                <button
                  key={k.id || idx}
                  type="button"
                  onClick={() => selectKitSlot(idx)}
                  className={`rounded-[var(--radius-sm)] border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                    idx === activeKitIdx
                      ? "border-foreground bg-primary text-primary-foreground"
                      : "border-border bg-surface text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {k.channelName || `Kit ${idx + 1}`}
                </button>
              ))}
              {kits.length < 5 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleAddNewKit}
                >
                  <Plus size={13} aria-hidden="true" />
                  <span>Add kit</span>
                </Button>
              )}
            </div>
          )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-[var(--radius-md)] border border-danger/25 bg-danger-bg px-3.5 py-2.5 text-xs text-danger"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              id="brand-channel-name"
              label="Channel name"
              value={channelName}
              onChange={(e) => setChannelName(e.target.value)}
              maxLength={60}
              placeholder="e.g. PNG Studios Dev"
            />
            <Input
              id="brand-tagline"
              label="Default kicker / tagline"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              maxLength={120}
              placeholder="e.g. WEEKLY DEEP DIVES"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="brand-primary-color"
                className="mb-1.5 block text-[13px] font-medium text-foreground"
              >
                Primary backdrop
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="brand-primary-color"
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-10 w-12 rounded-[var(--radius-md)] border border-control-border bg-surface p-1 cursor-pointer"
                />
                <span className="font-mono text-xs text-muted-foreground">
                  {primaryColor}
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="brand-accent-color"
                className="mb-1.5 block text-[13px] font-medium text-foreground"
              >
                Highlight / badge
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="brand-accent-color"
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-10 w-12 rounded-[var(--radius-md)] border border-control-border bg-surface p-1 cursor-pointer"
                />
                <span className="font-mono text-xs text-muted-foreground">
                  {accentColor}
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="brand-text-color"
                className="mb-1.5 block text-[13px] font-medium text-foreground"
              >
                Headline text
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="brand-text-color"
                  type="color"
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value)}
                  className="h-10 w-12 rounded-[var(--radius-md)] border border-control-border bg-surface p-1 cursor-pointer"
                />
                <span className="font-mono text-xs text-muted-foreground">
                  {textColor}
                </span>
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="brand-font-family"
              className="mb-1.5 block text-[13px] font-medium text-foreground"
            >
              Signature headline font
            </label>
            <select
              id="brand-font-family"
              value={fontFamily}
              onChange={(e) => setFontFamily(e.target.value)}
              className="h-10 w-full rounded-[var(--radius-md)] border border-control-border bg-surface px-3 text-sm text-foreground focus-visible:outline-2 cursor-pointer"
            >
              {BRAND_FONTS.map((ff) => (
                <option key={ff} value={ff}>
                  {ff.split(",")[0].replace(/'/g, "")}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-foreground">
              Channel logo watermark (PNG/JPEG/WebP, max 250KB)
            </span>
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleLogoUpload}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => logoInputRef.current?.click()}
              >
                <Upload size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>{logoDataUrl ? "Replace logo" : "Upload logo"}</span>
              </Button>
              {logoDataUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setLogoDataUrl("")}
                  className="text-danger hover:bg-danger-bg"
                >
                  <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Remove</span>
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
            {onOpenEditor && (
              <Button type="button" variant="secondary" onClick={onOpenEditor}>
                Open Thumbnail Editor
              </Button>
            )}
            <Button
              type="submit"
              loading={saving}
              disabled={saving || !canUseBrandKit}
            >
              {saving
                ? "Saving..."
                : !canUseBrandKit
                  ? "Creator Plan Required"
                  : "Save brand kit"}
            </Button>
          </div>
        </form>
      </Card>

      {/* Live Brand Swatch Preview */}
      <Card className="p-5 space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-subtle-foreground">
          Live brand preview
        </p>

        <div
          className="relative aspect-video w-full overflow-hidden rounded-lg border border-border p-4 flex flex-col justify-between"
          style={{ backgroundColor: primaryColor, fontFamily }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
              style={{ backgroundColor: accentColor, color: "#09090b" }}
            >
              {tagline || "CHANNEL KICKER"}
            </span>
            {logoDataUrl && (
              <img
                src={logoDataUrl}
                alt="Channel logo preview"
                className="h-8 w-8 rounded object-contain bg-black/25 p-0.5"
              />
            )}
          </div>

          <div>
            <p
              className="text-lg font-bold leading-tight"
              style={{ color: textColor }}
            >
              {channelName || "Your Channel Title"}
            </p>
            <p className="mt-0.5 text-xs opacity-80" style={{ color: textColor }}>
              Sample branded thumbnail style
            </p>
          </div>
        </div>
      </Card>
      </div>
    </div>
  );
};

export default BrandKitPanel;
