import { useCallback, useEffect, useRef, useState } from "react";
import { Canvas, Circle, FabricImage, IText, Rect, Shadow } from "fabric";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Circle as CircleIcon,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  ImagePlus,
  Italic,
  Layers,
  LayoutTemplate,
  Lock,
  Maximize2,
  MonitorPlay,
  Palette,
  Redo2,
  RefreshCw,
  RotateCcw,
  Square,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import toast from "react-hot-toast";
import Card from "../../ui/Card";
import Badge from "../../ui/Badge";
import Button from "../../ui/Button";
import VisualTemplateLibrary from "./VisualTemplateLibrary";
import YouTubePreviewModal from "./YouTubePreviewModal";
import ExportOptionsDialog from "./ExportOptionsDialog";
import BackgroundRemoverDialog from "./BackgroundRemoverDialog";
import { EDITOR_DIMENSIONS } from "../../../constants/editorTemplates";
import {
  clearEditorDraft,
  loadEditorDraft,
  saveEditorDraft,
} from "../../../utils/editorDrafts";
import {
  clampZoomLevel,
  computeCenteredImagePlacement,
  computeCoverImagePlacement,
  computeStageDisplaySize,
  ZOOM_STEP,
} from "./editorGeometry";
import { useAuth } from "../../../context/authStore";
import { useThumbnail } from "../../../context/thumbnailStore";
import { FEATURE_KEYS, hasFeature } from "../../../utils/entitlements";

const EXTRA_PROPS = [
  "layerId",
  "layerName",
  "isBackgroundImage",
  "selectable",
  "evented",
];

const FONT_FAMILIES = [
  "Inter, system-ui, sans-serif",
  "Impact, Haettenschweiler, 'Arial Narrow Bold', sans-serif",
  "Georgia, serif",
  "'Courier New', monospace",
];

const BG_SWATCHES = [
  "#18181b",
  "#09090b",
  "#0f172a",
  "#1e293b",
  "#fafafa",
  "#dc2626",
  "#2563eb",
];

function makeLayerId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `layer_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function getLayerLabel(obj) {
  if (obj.layerName) return obj.layerName;
  if (obj.isBackgroundImage) return "Background Image";
  if (obj.type === "i-text" || obj.type === "textbox" || obj.type === "text") {
    const snippet = String(obj.text || "Text").replace(/\s+/g, " ").trim();
    return snippet.slice(0, 22) || "Text Layer";
  }
  if (obj.type === "image") return "Image Layer";
  if (obj.type === "rect") return "Rectangle";
  if (obj.type === "circle") return "Circle";
  return "Layer";
}

function readSelectionSnapshot(obj) {
  if (!obj) return null;
  const isText =
    obj.type === "i-text" || obj.type === "textbox" || obj.type === "text";
  return {
    layerId: obj.layerId,
    type: obj.type,
    isText,
    isRect: obj.type === "rect",
    isShape: obj.type === "rect" || obj.type === "circle",
    isImage: obj.type === "image",
    isBackgroundImage: Boolean(obj.isBackgroundImage),
    layerName: getLayerLabel(obj),
    text: isText ? obj.text || "" : "",
    fill: typeof obj.fill === "string" ? obj.fill : "#ffffff",
    fontSize: Number(obj.fontSize) || 64,
    fontWeight: obj.fontWeight || "bold",
    fontStyle: obj.fontStyle || "normal",
    textAlign: obj.textAlign || "left",
    fontFamily: obj.fontFamily || FONT_FAMILIES[0],
    stroke: typeof obj.stroke === "string" ? obj.stroke : "#000000",
    strokeWidth: Number(obj.strokeWidth) || 0,
    opacity: typeof obj.opacity === "number" ? obj.opacity : 1,
    angle: Math.round(Number(obj.angle) || 0),
    rx: Number(obj.rx) || 0,
    hasShadow: Boolean(obj.shadow),
    locked: obj.selectable === false,
    visible: obj.visible !== false,
  };
}

function formatSavedTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

const ThumbnailEditor = () => {
  const { user } = useAuth();
  const { history, editorTarget, setEditorTarget } = useThumbnail();

  const canvasElRef = useRef(null);
  const stageWrapRef = useRef(null);
  const fabricRef = useRef(null);
  const fileInputRef = useRef(null);
  const replaceFileInputRef = useRef(null);
  const restoringRef = useRef(false);
  const autoSaveTimerRef = useRef(null);
  const undoStackRef = useRef([]);
  const redoStackRef = useRef([]);
  const objectUrlsRef = useRef(new Set());

  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [backgroundColor, setBackgroundColor] = useState("#18181b");
  const [zoomLevel, setZoomLevel] = useState(1);
  const [layers, setLayers] = useState([]);
  const [selectedProps, setSelectedProps] = useState(null);
  const [leftTab, setLeftTab] = useState("layers");
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState("");
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyPickMode, setHistoryPickMode] = useState("background");
  const [ytPreviewOpen, setYtPreviewOpen] = useState(false);
  const [ytPreviewUrl, setYtPreviewUrl] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const [bgRemoverOpen, setBgRemoverOpen] = useState(false);
  const [bgRemoverSourceUrl, setBgRemoverSourceUrl] = useState("");

  const dims = EDITOR_DIMENSIONS[aspectRatio] || EDITOR_DIMENSIONS["16:9"];
  const aspectRatioRef = useRef(aspectRatio);
  const backgroundColorRef = useRef(backgroundColor);
  const dimsRef = useRef(dims);
  const zoomLevelRef = useRef(zoomLevel);

  useEffect(() => {
    aspectRatioRef.current = aspectRatio;
    dimsRef.current = dims;
  }, [aspectRatio, dims]);

  useEffect(() => {
    backgroundColorRef.current = backgroundColor;
  }, [backgroundColor]);

  useEffect(() => {
    zoomLevelRef.current = zoomLevel;
  }, [zoomLevel]);

  const serializeCanvas = useCallback((canvas) => {
    return canvas.toObject(EXTRA_PROPS);
  }, []);

  const refreshLayersAndSelection = useCallback((canvas) => {
    if (!canvas || canvas.disposed) return;
    const objects = canvas.getObjects().map((obj) => {
      if (!obj.layerId) obj.layerId = makeLayerId();
      return obj;
    });

    const summary = [...objects].reverse().map((obj) => ({
      layerId: obj.layerId,
      name: getLayerLabel(obj),
      type: obj.type,
      visible: obj.visible !== false,
      locked: obj.selectable === false,
      isBackgroundImage: Boolean(obj.isBackgroundImage),
    }));

    setLayers(summary);
    const active = canvas.getActiveObject();
    setSelectedProps(readSelectionSnapshot(active));
  }, []);

  const scheduleDraftSave = useCallback(
    (canvas, nextRatio, nextBg) => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
      autoSaveTimerRef.current = window.setTimeout(() => {
        if (!canvas || canvas.disposed) return;
        const json = serializeCanvas(canvas);
        const res = saveEditorDraft(user?._id, {
          aspectRatio: nextRatio,
          backgroundColor: nextBg,
          canvasJson: json,
        });
        if (res.saved) {
          setDraftSavedAt(res.savedAt);
        }
      }, 650);
    },
    [serializeCanvas, user?._id]
  );

  const pushHistorySnapshot = useCallback(
    (canvas) => {
      if (!canvas || canvas.disposed || restoringRef.current) return;
      const snap = JSON.stringify(serializeCanvas(canvas));
      const stack = undoStackRef.current;
      if (stack[stack.length - 1] === snap) return;
      stack.push(snap);
      if (stack.length > 25) stack.shift();
      redoStackRef.current = [];
      setCanUndo(stack.length > 1);
      setCanRedo(false);
    },
    [serializeCanvas]
  );

  const fitCanvasResponsive = useCallback((canvas, targetDims, targetZoom) => {
    if (!canvas || canvas.disposed || !stageWrapRef.current) return;
    const availWidth = Math.max(240, stageWrapRef.current.clientWidth - 24);
    const maxHeight = Math.max(300, Math.round(window.innerHeight * 0.64));
    const effectiveZoom =
      typeof targetZoom === "number" ? targetZoom : zoomLevelRef.current;
    const { displayWidth, displayHeight } = computeStageDisplaySize(
      availWidth,
      maxHeight,
      targetDims.width,
      targetDims.height,
      effectiveZoom
    );
    canvas.setDimensions(
      { width: `${displayWidth}px`, height: `${displayHeight}px` },
      { cssOnly: true }
    );
    canvas.calcOffset();
  }, []);

  const placeImageLayer = useCallback(
    async (
      imageUrl,
      { asBackground = false, replaceLayerId = null, promptTitle = "" } = {}
    ) => {
      const canvas = fabricRef.current;
      if (!canvas || canvas.disposed) return;

      try {
        const isRemoteHttp = /^https?:\/\//i.test(imageUrl);
        const img = await FabricImage.fromURL(
          imageUrl,
          isRemoteHttp ? { crossOrigin: "anonymous" } : {}
        );
        if (!canvas || canvas.disposed) return;

        const targetW = canvas.width || dimsRef.current.width || 1280;
        const targetH = canvas.height || dimsRef.current.height || 720;

        if (asBackground) {
          const existingBg = canvas
            .getObjects()
            .find((o) => o.isBackgroundImage);
          if (existingBg) {
            canvas.remove(existingBg);
          }

          const placement = computeCoverImagePlacement(
            img.width,
            img.height,
            targetW,
            targetH
          );

          img.set({
            layerId: makeLayerId(),
            layerName: promptTitle
              ? `BG: ${promptTitle.slice(0, 18)}`
              : "AI Background",
            isBackgroundImage: true,
            originX: placement.originX,
            originY: placement.originY,
            scaleX: placement.scaleX,
            scaleY: placement.scaleY,
            left: placement.left,
            top: placement.top,
            selectable: false,
            evented: false,
          });
          img.setCoords();
          canvas.insertAt(0, img);
          canvas.discardActiveObject();
        } else {
          const existingTarget = replaceLayerId
            ? canvas.getObjects().find((o) => o.layerId === replaceLayerId)
            : null;
          const existingIndex = existingTarget
            ? canvas.getObjects().indexOf(existingTarget)
            : -1;

          const placement = computeCenteredImagePlacement(
            img.width,
            img.height,
            targetW,
            targetH,
            0.72
          );

          img.set({
            layerId: makeLayerId(),
            layerName: existingTarget
              ? getLayerLabel(existingTarget)
              : promptTitle
                ? `Image: ${promptTitle.slice(0, 16)}`
                : "Image Layer",
            originX: placement.originX,
            originY: placement.originY,
            scaleX: placement.scaleX,
            scaleY: placement.scaleY,
            left: existingTarget ? existingTarget.left ?? placement.left : placement.left,
            top: existingTarget ? existingTarget.top ?? placement.top : placement.top,
            angle: existingTarget ? existingTarget.angle || 0 : 0,
            opacity: existingTarget && typeof existingTarget.opacity === "number" ? existingTarget.opacity : 1,
            selectable: true,
            evented: true,
          });

          if (existingTarget) {
            canvas.remove(existingTarget);
            canvas.insertAt(Math.max(0, existingIndex), img);
          } else {
            canvas.add(img);
          }
          img.setCoords();
          canvas.setActiveObject(img);
        }

        canvas.calcOffset();
        canvas.requestRenderAll();
        refreshLayersAndSelection(canvas);
        pushHistorySnapshot(canvas);
        scheduleDraftSave(
          canvas,
          aspectRatioRef.current,
          backgroundColorRef.current
        );
      } catch {
        toast.error(
          "Could not load image into canvas (CORS or unavailable URL)."
        );
      }
    },
    [pushHistorySnapshot, refreshLayersAndSelection, scheduleDraftSave]
  );

  // Initialize Fabric.js Canvas once on mount
  useEffect(() => {
    const el = canvasElRef.current;
    if (!el) return undefined;

    let cancelled = false;
    const savedDraft = loadEditorDraft(user?._id);
    const initialTarget = editorTarget;
    const initRatio = initialTarget?.aspectRatio || savedDraft?.aspectRatio || "16:9";
    const initDims = EDITOR_DIMENSIONS[initRatio] || EDITOR_DIMENSIONS["16:9"];
    const initBg = savedDraft?.backgroundColor || "#18181b";

    const canvas = new Canvas(el, {
      width: initDims.width,
      height: initDims.height,
      backgroundColor: initBg,
      preserveObjectStacking: true,
      selectionColor: "rgba(255, 255, 255, 0.14)",
      selectionBorderColor: "#ffffff",
      selectionLineWidth: 1.5,
    });

    fabricRef.current = canvas;

    const handleSync = () => {
      if (cancelled || canvas.disposed) return;
      refreshLayersAndSelection(canvas);
      pushHistorySnapshot(canvas);
      scheduleDraftSave(
        canvas,
        aspectRatioRef.current,
        canvas.backgroundColor || backgroundColorRef.current
      );
    };

    const handleSelection = () => {
      if (cancelled || canvas.disposed) return;
      setSelectedProps(readSelectionSnapshot(canvas.getActiveObject()));
    };

    canvas.on("object:added", handleSync);
    canvas.on("object:removed", handleSync);
    canvas.on("object:modified", handleSync);
    canvas.on("text:changed", handleSync);
    canvas.on("selection:created", handleSelection);
    canvas.on("selection:updated", handleSelection);
    canvas.on("selection:cleared", handleSelection);

    fitCanvasResponsive(canvas, initDims, 1);

    const observer = new ResizeObserver(() => {
      if (!canvas.disposed) {
        const curDims = dimsRef.current || initDims;
        fitCanvasResponsive(
          canvas,
          {
            width: canvas.width || curDims.width,
            height: canvas.height || curDims.height,
          },
          zoomLevelRef.current
        );
      }
    });
    if (stageWrapRef.current) {
      observer.observe(stageWrapRef.current);
    }

    (async () => {
      restoringRef.current = true;
      try {
        if (initialTarget?.imageUrl) {
          setAspectRatio(initRatio);
          setBackgroundColor("#18181b");
          setEditorTarget(null);
          await placeImageLayer(initialTarget.imageUrl, {
            asBackground: true,
            promptTitle: initialTarget.originalPrompt || "",
          });
          if (!cancelled && !canvas.disposed) {
            toast.success("Loaded AI thumbnail into studio editor.");
          }
        } else if (savedDraft?.canvasJson) {
          setAspectRatio(initRatio);
          setBackgroundColor(initBg);
          if (savedDraft.savedAt) {
            setDraftSavedAt(savedDraft.savedAt);
          }
          await canvas.loadFromJSON(savedDraft.canvasJson);
          if (cancelled || canvas.disposed) return;
          canvas.getObjects().forEach((obj) => obj.setCoords());
          canvas.calcOffset();
          canvas.renderAll();
        } else {
          const starterHeadline = new IText("YOUR TITLE HERE", {
            layerId: makeLayerId(),
            layerName: "Headline",
            originX: "left",
            originY: "top",
            left: 80,
            top: 230,
            fontSize: 96,
            fontWeight: "bold",
            fill: "#ffffff",
            fontFamily: FONT_FAMILIES[0],
            shadow: new Shadow({
              color: "rgba(0,0,0,0.7)",
              blur: 14,
              offsetX: 0,
              offsetY: 4,
            }),
          });
          const starterSub = new IText("Double-click any text to edit", {
            layerId: makeLayerId(),
            layerName: "Subtitle",
            originX: "left",
            originY: "top",
            left: 84,
            top: 356,
            fontSize: 34,
            fontWeight: "normal",
            fill: "#d4d4d8",
            fontFamily: FONT_FAMILIES[0],
          });
          canvas.add(starterHeadline, starterSub);
          canvas.setActiveObject(starterHeadline);
          canvas.renderAll();
        }
      } finally {
        restoringRef.current = false;
        if (!cancelled && !canvas.disposed) {
          refreshLayersAndSelection(canvas);
          undoStackRef.current = [JSON.stringify(serializeCanvas(canvas))];
          redoStackRef.current = [];
          setCanUndo(false);
          setCanRedo(false);
        }
      }
    })();

    const trackedObjectUrls = objectUrlsRef.current;
    return () => {
      cancelled = true;
      observer.disconnect();
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
      trackedObjectUrls.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      });
      trackedObjectUrls.clear();
      canvas.dispose();
      fabricRef.current = null;
    };
    // Mount-only Fabric initialization; user-triggered actions update canvas imperatively
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-fit responsive size whenever aspectRatio or zoomLevel changes
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas || canvas.disposed) return;
    fitCanvasResponsive(canvas, dims, zoomLevel);
  }, [dims, zoomLevel, fitCanvasResponsive]);

  const handleAspectRatioChange = (nextRatio) => {
    const canvas = fabricRef.current;
    const nextDims = EDITOR_DIMENSIONS[nextRatio];
    if (!canvas || canvas.disposed || !nextDims) return;

    setAspectRatio(nextRatio);
    canvas.setDimensions({ width: nextDims.width, height: nextDims.height });

    const bgImg = canvas.getObjects().find((o) => o.isBackgroundImage);
    if (bgImg) {
      const placement = computeCoverImagePlacement(
        bgImg.width,
        bgImg.height,
        nextDims.width,
        nextDims.height
      );
      bgImg.set({
        originX: placement.originX,
        originY: placement.originY,
        scaleX: placement.scaleX,
        scaleY: placement.scaleY,
        left: placement.left,
        top: placement.top,
      });
      bgImg.setCoords();
    }

    fitCanvasResponsive(canvas, nextDims, zoomLevel);
    canvas.requestRenderAll();
    pushHistorySnapshot(canvas);
    scheduleDraftSave(canvas, nextRatio, backgroundColor);
  };

  const handleZoomChange = (nextZoom) => {
    setZoomLevel(clampZoomLevel(nextZoom));
  };

  const handleBackgroundColorChange = (color) => {
    const canvas = fabricRef.current;
    if (!canvas || canvas.disposed) return;
    setBackgroundColor(color);
    canvas.backgroundColor = color;
    canvas.requestRenderAll();
    pushHistorySnapshot(canvas);
    scheduleDraftSave(canvas, aspectRatio, color);
  };

  const handleUndo = useCallback(async () => {
    const canvas = fabricRef.current;
    if (!canvas || canvas.disposed || undoStackRef.current.length <= 1) return;

    const currentSnap = undoStackRef.current.pop();
    redoStackRef.current.push(currentSnap);
    const prevSnap = undoStackRef.current[undoStackRef.current.length - 1];

    restoringRef.current = true;
    try {
      await canvas.loadFromJSON(JSON.parse(prevSnap));
      canvas.getObjects().forEach((obj) => obj.setCoords());
      canvas.calcOffset();
      canvas.renderAll();
      refreshLayersAndSelection(canvas);
      scheduleDraftSave(canvas, aspectRatio, backgroundColor);
    } finally {
      restoringRef.current = false;
      setCanUndo(undoStackRef.current.length > 1);
      setCanRedo(redoStackRef.current.length > 0);
    }
  }, [aspectRatio, backgroundColor, refreshLayersAndSelection, scheduleDraftSave]);

  const handleRedo = useCallback(async () => {
    const canvas = fabricRef.current;
    if (!canvas || canvas.disposed || redoStackRef.current.length === 0) return;

    const nextSnap = redoStackRef.current.pop();
    undoStackRef.current.push(nextSnap);

    restoringRef.current = true;
    try {
      await canvas.loadFromJSON(JSON.parse(nextSnap));
      canvas.getObjects().forEach((obj) => obj.setCoords());
      canvas.calcOffset();
      canvas.renderAll();
      refreshLayersAndSelection(canvas);
      scheduleDraftSave(canvas, aspectRatio, backgroundColor);
    } finally {
      restoringRef.current = false;
      setCanUndo(undoStackRef.current.length > 1);
      setCanRedo(redoStackRef.current.length > 0);
    }
  }, [aspectRatio, backgroundColor, refreshLayersAndSelection, scheduleDraftSave]);

  // Keyboard shortcuts (Delete layer, Ctrl+Z / Ctrl+Y)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const canvas = fabricRef.current;
      if (!canvas || canvas.disposed) return;

      const active = canvas.getActiveObject();
      if (active?.isEditing) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
        return;
      }

      if ((e.key === "Delete" || e.key === "Backspace") && active) {
        e.preventDefault();
        canvas.remove(active);
        canvas.discardActiveObject();
        canvas.requestRenderAll();
        return;
      }

      if (
        active &&
        active.selectable !== false &&
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx =
          e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        active.set({
          left: (active.left || 0) + dx,
          top: (active.top || 0) + dy,
        });
        active.setCoords();
        canvas.requestRenderAll();
        refreshLayersAndSelection(canvas);
        pushHistorySnapshot(canvas);
        scheduleDraftSave(
          canvas,
          aspectRatioRef.current,
          backgroundColorRef.current
        );
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo, pushHistorySnapshot, refreshLayersAndSelection, scheduleDraftSave]);

  const addTextLayer = (preset = "headline") => {
    const canvas = fabricRef.current;
    if (!canvas || canvas.disposed) return;

    const isHeadline = preset === "headline";
    const textObj = new IText(
      isHeadline ? "BOLD HEADLINE" : "Subtitle / callout",
      {
        layerId: makeLayerId(),
        layerName: isHeadline ? "Headline" : "Subtitle",
        originX: "left",
        originY: "top",
        left: 90,
        top: isHeadline ? 140 : 320,
        fontSize: isHeadline ? 84 : 38,
        fontWeight: isHeadline ? "bold" : "600",
        fill: "#ffffff",
        fontFamily: FONT_FAMILIES[0],
        shadow: isHeadline
          ? new Shadow({
              color: "rgba(0,0,0,0.72)",
              blur: 12,
              offsetX: 0,
              offsetY: 4,
            })
          : null,
      }
    );
    textObj.setCoords();
    canvas.add(textObj);
    canvas.setActiveObject(textObj);
    canvas.requestRenderAll();
  };

  const addShapeLayer = (kind = "rect") => {
    const canvas = fabricRef.current;
    if (!canvas || canvas.disposed) return;

    const shape =
      kind === "circle"
        ? new Circle({
            layerId: makeLayerId(),
            layerName: "Circle Accent",
            originX: "left",
            originY: "top",
            left: 140,
            top: 140,
            radius: 90,
            fill: "#ffffff",
            stroke: "#18181b",
            strokeWidth: 4,
          })
        : new Rect({
            layerId: makeLayerId(),
            layerName: "Banner Box",
            originX: "left",
            originY: "top",
            left: 100,
            top: 180,
            width: 360,
            height: 92,
            fill: "#dc2626",
            rx: 14,
            ry: 14,
          });

    shape.setCoords();
    canvas.add(shape);
    canvas.setActiveObject(shape);
    canvas.requestRenderAll();
  };

  const handleUploadImage = (e, { replace = false } = {}) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file.");
      e.target.value = "";
      return;
    }

    const replaceLayerId =
      replace && selectedProps?.isImage ? selectedProps.layerId : null;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        placeImageLayer(reader.result, {
          asBackground: false,
          replaceLayerId,
          promptTitle: file.name.replace(/\.[^/.]+$/, ""),
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleApplyTemplate = (template, { preserveBackground = false } = {}) => {
    const canvas = fabricRef.current;
    if (!canvas || canvas.disposed) return;

    restoringRef.current = true;
    try {
      const targetRatio = template.aspectRatio || aspectRatio;
      const targetDims = EDITOR_DIMENSIONS[targetRatio] || dims;

      if (targetRatio !== aspectRatio) {
        setAspectRatio(targetRatio);
        canvas.setDimensions({
          width: targetDims.width,
          height: targetDims.height,
        });
        fitCanvasResponsive(canvas, targetDims);
      }

      const bgObjects = canvas.getObjects().filter((o) => o.isBackgroundImage);
      canvas.clear();

      if (preserveBackground && bgObjects.length > 0) {
        canvas.backgroundColor = backgroundColor;
        canvas.add(bgObjects[0]);
      } else {
        setBackgroundColor(template.backgroundColor);
        canvas.backgroundColor = template.backgroundColor;
      }

      for (const spec of template.layers) {
        if (spec.type === "rect") {
          canvas.add(
            new Rect({
              layerId: makeLayerId(),
              layerName: spec.name || "Shape",
              originX: "left",
              originY: "top",
              left: spec.left,
              top: spec.top,
              width: spec.width,
              height: spec.height,
              fill: spec.fill,
              stroke: spec.stroke || undefined,
              strokeWidth: spec.strokeWidth || 0,
              rx: spec.rx || 0,
              ry: spec.rx || 0,
            })
          );
        } else if (spec.type === "text") {
          canvas.add(
            new IText(spec.text, {
              layerId: makeLayerId(),
              layerName: spec.name || "Text",
              originX: "left",
              originY: "top",
              left: spec.left,
              top: spec.top,
              fontSize: spec.fontSize || 64,
              fontWeight: spec.fontWeight || "bold",
              fill: spec.fill || "#ffffff",
              lineHeight: spec.lineHeight || 1.12,
              fontFamily: spec.fontFamily || FONT_FAMILIES[0],
              stroke: spec.stroke || undefined,
              strokeWidth: spec.strokeWidth || 0,
            })
          );
        }
      }

      canvas.renderAll();
    } finally {
      restoringRef.current = false;
      refreshLayersAndSelection(canvas);
      pushHistorySnapshot(canvas);
      scheduleDraftSave(
        canvas,
        template.aspectRatio || aspectRatio,
        preserveBackground ? backgroundColor : template.backgroundColor
      );
    }

    toast.success(`Applied "${template.name}" template.`);
  };

  const findLayerById = (layerId) => {
    const canvas = fabricRef.current;
    if (!canvas || canvas.disposed) return null;
    return canvas.getObjects().find((o) => o.layerId === layerId) || null;
  };

  const updateActiveObject = (patch) => {
    const canvas = fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || canvas.disposed || !obj) return;

    if ("hasShadow" in patch) {
      obj.set(
        "shadow",
        patch.hasShadow
          ? new Shadow({
              color: "rgba(0,0,0,0.75)",
              blur: 14,
              offsetX: 0,
              offsetY: 4,
            })
          : null
      );
      delete patch.hasShadow;
    }

    if ("rx" in patch && obj.type === "rect") {
      obj.set({ rx: patch.rx, ry: patch.rx });
      delete patch.rx;
    }

    if (Object.keys(patch).length > 0) {
      obj.set(patch);
    }

    obj.setCoords();
    canvas.requestRenderAll();
    refreshLayersAndSelection(canvas);
    pushHistorySnapshot(canvas);
    scheduleDraftSave(canvas, aspectRatio, backgroundColor);
  };

  const selectLayer = (layerId) => {
    const canvas = fabricRef.current;
    const target = findLayerById(layerId);
    if (!canvas || !target) return;
    if (target.selectable !== false) {
      canvas.setActiveObject(target);
    } else {
      canvas.discardActiveObject();
      setSelectedProps(readSelectionSnapshot(target));
    }
    canvas.requestRenderAll();
  };

  const toggleLayerVisibility = (layerId) => {
    const canvas = fabricRef.current;
    const target = findLayerById(layerId);
    if (!canvas || !target) return;
    target.set("visible", target.visible === false);
    if (target.visible === false && canvas.getActiveObject() === target) {
      canvas.discardActiveObject();
    }
    canvas.requestRenderAll();
    refreshLayersAndSelection(canvas);
    pushHistorySnapshot(canvas);
    scheduleDraftSave(canvas, aspectRatio, backgroundColor);
  };

  const toggleLayerLock = (layerId) => {
    const canvas = fabricRef.current;
    const target = findLayerById(layerId);
    if (!canvas || !target) return;
    const nextLocked = target.selectable !== false;
    target.set({ selectable: !nextLocked, evented: !nextLocked });
    if (nextLocked && canvas.getActiveObject() === target) {
      canvas.discardActiveObject();
    }
    canvas.requestRenderAll();
    refreshLayersAndSelection(canvas);
    pushHistorySnapshot(canvas);
    scheduleDraftSave(canvas, aspectRatio, backgroundColor);
  };

  const moveLayerOrder = (direction) => {
    const canvas = fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;
    if (direction === "up") {
      canvas.bringObjectForward(obj);
    } else {
      canvas.sendObjectBackwards(obj);
    }
    canvas.requestRenderAll();
    refreshLayersAndSelection(canvas);
    pushHistorySnapshot(canvas);
    scheduleDraftSave(canvas, aspectRatio, backgroundColor);
  };

  const duplicateSelected = async () => {
    const canvas = fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;
    const cloned = await obj.clone();
    cloned.set({
      layerId: makeLayerId(),
      layerName: `${getLayerLabel(obj)} Copy`,
      left: (obj.left || 0) + 28,
      top: (obj.top || 0) + 28,
    });
    canvas.add(cloned);
    canvas.setActiveObject(cloned);
    canvas.requestRenderAll();
  };

  const deleteLayerById = (layerId) => {
    const canvas = fabricRef.current;
    const target = layerId ? findLayerById(layerId) : canvas?.getActiveObject();
    if (!canvas || !target) return;
    canvas.remove(target);
    canvas.discardActiveObject();
    canvas.requestRenderAll();
  };

  const handleResetCanvas = () => {
    const canvas = fabricRef.current;
    if (!canvas || canvas.disposed) return;
    clearEditorDraft(user?._id);
    setDraftSavedAt("");
    canvas.clear();
    canvas.backgroundColor = "#18181b";
    setBackgroundColor("#18181b");
    canvas.requestRenderAll();
    refreshLayersAndSelection(canvas);
    pushHistorySnapshot(canvas);
    toast.success("Cleared editor canvas.");
  };

  const handleOpenYouTubePreview = () => {
    const canvas = fabricRef.current;
    if (!canvas || canvas.disposed) return;
    canvas.discardActiveObject();
    canvas.renderAll();
    try {
      const dataUrl = canvas.toDataURL({
        format: "jpeg",
        quality: 0.9,
        multiplier: 0.75,
      });
      setYtPreviewUrl(dataUrl);
      setYtPreviewOpen(true);
    } catch {
      toast.error(
        "Unable to preview canvas snapshot because an external image blocked export."
      );
    }
  };

  const handleExport = async ({ format, scale, quality, filename }) => {
    const canvas = fabricRef.current;
    if (!canvas || canvas.disposed) return;
    canvas.discardActiveObject();
    canvas.renderAll();

    try {
      const dataUrl = canvas.toDataURL({
        format,
        quality,
        multiplier: scale,
      });
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = `${filename}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success(`Exported ${filename}.${format}`);
    } catch {
      toast.error(
        "Export blocked by cross-origin image security policy. Try uploading the image directly from your device."
      );
    }
  };

  const handleApplyBrandStyle = () => {
    const canvas = fabricRef.current;
    const brandKit = user?.brandKit;
    if (!canvas || canvas.disposed || !brandKit) return;

    const nextBg = brandKit.primaryColor || "#18181b";
    setBackgroundColor(nextBg);
    canvas.backgroundColor = nextBg;

    const brandHeadline = new IText(
      (brandKit.tagline || brandKit.channelName || "BRAND TITLE").toUpperCase(),
      {
        layerId: makeLayerId(),
        layerName: "Brand Headline",
        originX: "left",
        originY: "top",
        left: 72,
        top: Math.round((canvas.height || 720) * 0.65),
        fontSize: 74,
        fontWeight: "bold",
        fill: brandKit.textColor || "#ffffff",
        fontFamily: brandKit.fontFamily || FONT_FAMILIES[0],
        shadow: new Shadow({
          color: "rgba(0,0,0,0.72)",
          blur: 12,
          offsetX: 0,
          offsetY: 4,
        }),
      }
    );

    const accentBar = new Rect({
      layerId: makeLayerId(),
      layerName: "Brand Accent",
      originX: "left",
      originY: "top",
      left: 72,
      top: Math.round((canvas.height || 720) * 0.59),
      width: 220,
      height: 12,
      fill: brandKit.accentColor || "#38bdf8",
      rx: 6,
      ry: 6,
    });

    canvas.add(accentBar, brandHeadline);
    canvas.setActiveObject(brandHeadline);
    canvas.requestRenderAll();
    toast.success("Applied brand styling to canvas.");
  };

  const handleOpenBgRemover = () => {
    if (!hasFeature(user, FEATURE_KEYS.ADVANCED_EDITOR)) {
      toast.error(
        "Background cutout requires the Creator plan (₹99/mo). Standard canvas editing and exports remain free."
      );
      return;
    }

    const canvas = fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj || obj.type !== "image") return;

    const src =
      typeof obj.getSrc === "function"
        ? obj.getSrc()
        : obj._element?.currentSrc || obj._element?.src || "";
    if (!src) {
      toast.error("Could not read image source.");
      return;
    }
    setBgRemoverSourceUrl(src);
    setBgRemoverOpen(true);
  };

  const handleApplyBgCutout = async (cutoutDataUrl) => {
    const canvas = fabricRef.current;
    const active = canvas?.getActiveObject();
    if (!canvas || canvas.disposed) return;

    try {
      const nextImg = await FabricImage.fromURL(cutoutDataUrl, {
        crossOrigin: "anonymous",
      });
      if (canvas.disposed) return;

      if (active && active.type === "image") {
        nextImg.set({
          layerId: makeLayerId(),
          layerName: `${getLayerLabel(active)} (Cutout)`,
          originX: active.originX || "center",
          originY: active.originY || "center",
          left: active.left,
          top: active.top,
          scaleX: active.scaleX,
          scaleY: active.scaleY,
          angle: active.angle || 0,
        });
        nextImg.setCoords();
        const idx = canvas.getObjects().indexOf(active);
        canvas.remove(active);
        canvas.insertAt(Math.max(0, idx), nextImg);
      } else {
        canvas.add(nextImg);
      }
      canvas.setActiveObject(nextImg);
      canvas.requestRenderAll();
      toast.success("Replaced layer with transparent cutout.");
    } catch {
      toast.error("Could not apply transparent cutout.");
    }
  };

  const hasBackgroundImage = layers.some((l) => l.isBackgroundImage);
  const brandKit = user?.brandKit || null;

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3 sm:px-4">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="editor-aspect-ratio" className="sr-only">
            Canvas aspect ratio
          </label>
          <select
            id="editor-aspect-ratio"
            value={aspectRatio}
            onChange={(e) => handleAspectRatioChange(e.target.value)}
            className="h-9 rounded-[var(--radius-md)] border border-control-border bg-surface px-2.5 text-xs font-medium text-foreground focus-visible:outline-2 cursor-pointer"
          >
            {Object.entries(EDITOR_DIMENSIONS).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-foreground hover:bg-surface-hover disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Undo2 size={15} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!canRedo}
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-foreground hover:bg-surface-hover disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Redo2 size={15} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <div
            className="flex items-center gap-1 border-l border-border pl-2"
            aria-label="Canvas zoom controls"
          >
            <button
              type="button"
              onClick={() => handleZoomChange(zoomLevel - ZOOM_STEP)}
              disabled={zoomLevel <= 0.5}
              title="Zoom out"
              aria-label="Zoom out"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-foreground hover:bg-surface-hover disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ZoomOut size={15} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleZoomChange(1)}
              title="Fit canvas to viewport"
              aria-label="Fit canvas to viewport"
              className="inline-flex h-9 items-center gap-1 rounded-[var(--radius-md)] border border-border bg-surface px-2.5 text-xs font-medium tabular-nums text-foreground hover:bg-surface-hover cursor-pointer"
            >
              <Maximize2 size={13} strokeWidth={1.75} aria-hidden="true" />
              <span>{Math.round(zoomLevel * 100)}%</span>
            </button>
            <button
              type="button"
              onClick={() => handleZoomChange(zoomLevel + ZOOM_STEP)}
              disabled={zoomLevel >= 2}
              title="Zoom in"
              aria-label="Zoom in"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-foreground hover:bg-surface-hover disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ZoomIn size={15} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          {draftSavedAt && (
            <Badge variant="neutral" className="hidden sm:inline-flex">
              Draft auto-saved · {formatSavedTime(draftSavedAt)}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleResetCanvas}
            title="Clear canvas and discard local draft"
          >
            <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Reset</span>
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={handleOpenYouTubePreview}
          >
            <MonitorPlay size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>YouTube preview</span>
          </Button>

          <Button size="sm" onClick={() => setExportOpen(true)}>
            <Download size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Export</span>
          </Button>
        </div>
      </Card>

      {/* Main 3-Pane Studio Layout */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[280px_minmax(0,1fr)_280px] xl:items-start">
        {/* Left Panel: Layers & Templates */}
        <Card className="p-4 space-y-4">
          <div
            role="tablist"
            aria-label="Editor left panels"
            className="grid grid-cols-2 gap-1 rounded-[var(--radius-md)] border border-border bg-surface-subtle p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={leftTab === "layers"}
              onClick={() => setLeftTab("layers")}
              className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-[var(--radius-sm)] text-xs font-medium cursor-pointer ${
                leftTab === "layers"
                  ? "bg-surface text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Layers size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Layers ({layers.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={leftTab === "templates"}
              onClick={() => setLeftTab("templates")}
              className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-[var(--radius-sm)] text-xs font-medium cursor-pointer ${
                leftTab === "templates"
                  ? "bg-surface text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutTemplate size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Templates</span>
            </button>
          </div>

          {leftTab === "layers" ? (
            <div className="space-y-4">
              {/* Add Layer Actions */}
              <div className="space-y-2">
                <p className="text-[11px] font-medium uppercase tracking-wider text-subtle-foreground">
                  Add layers
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => addTextLayer("headline")}
                    className="justify-start text-xs"
                  >
                    <Type size={14} strokeWidth={1.75} aria-hidden="true" />
                    <span>Headline</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => addTextLayer("subtitle")}
                    className="justify-start text-xs"
                  >
                    <Type size={13} strokeWidth={1.75} aria-hidden="true" />
                    <span>Subtitle</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => addShapeLayer("rect")}
                    className="justify-start text-xs"
                  >
                    <Square size={14} strokeWidth={1.75} aria-hidden="true" />
                    <span>Banner Box</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => addShapeLayer("circle")}
                    className="justify-start text-xs"
                  >
                    <CircleIcon size={14} strokeWidth={1.75} aria-hidden="true" />
                    <span>Circle</span>
                  </Button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadImage(e, { replace: false })}
                  className="hidden"
                />
                <input
                  ref={replaceFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadImage(e, { replace: true })}
                  className="hidden"
                />

                <div className="grid grid-cols-1 gap-2 pt-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    className="justify-start text-xs"
                  >
                    <Upload size={14} strokeWidth={1.75} aria-hidden="true" />
                    <span>Upload image layer</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setHistoryPickMode("background");
                      setHistoryModalOpen(true);
                    }}
                    className="justify-start text-xs"
                  >
                    <ImagePlus size={14} strokeWidth={1.75} aria-hidden="true" />
                    <span>Import from AI history</span>
                  </Button>
                </div>
              </div>

              {/* Layer Stack */}
              <div className="space-y-2 border-t border-border pt-3">
                <p className="text-[11px] font-medium uppercase tracking-wider text-subtle-foreground">
                  Layer stack
                </p>

                {layers.length === 0 ? (
                  <p className="rounded-[var(--radius-md)] border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
                    No layers yet. Add text, shapes, or a template above.
                  </p>
                ) : (
                  <div className="max-h-[260px] space-y-1.5 overflow-y-auto pr-0.5">
                    {layers.map((layer) => {
                      const active = selectedProps?.layerId === layer.layerId;
                      return (
                        <div
                          key={layer.layerId}
                          className={`flex items-center gap-1.5 rounded-[var(--radius-md)] border px-2 py-1.5 text-xs transition-colors ${
                            active
                              ? "border-foreground bg-surface-selected text-foreground"
                              : "border-border bg-surface text-muted-foreground hover:bg-surface-hover"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => selectLayer(layer.layerId)}
                            className="min-w-0 flex-1 truncate text-left font-medium text-foreground cursor-pointer"
                          >
                            {layer.name}
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleLayerVisibility(layer.layerId)}
                            aria-label={
                              layer.visible ? "Hide layer" : "Show layer"
                            }
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-muted-foreground hover:bg-surface hover:text-foreground cursor-pointer"
                          >
                            {layer.visible ? (
                              <Eye size={13} aria-hidden="true" />
                            ) : (
                              <EyeOff size={13} aria-hidden="true" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleLayerLock(layer.layerId)}
                            aria-label={
                              layer.locked ? "Unlock layer" : "Lock layer"
                            }
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-muted-foreground hover:bg-surface hover:text-foreground cursor-pointer"
                          >
                            {layer.locked ? (
                              <Lock size={13} aria-hidden="true" />
                            ) : (
                              <Unlock size={13} aria-hidden="true" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => deleteLayerById(layer.layerId)}
                            aria-label={`Delete ${layer.name}`}
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-danger hover:bg-danger-bg cursor-pointer"
                          >
                            <Trash2 size={13} aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="max-h-[540px] overflow-y-auto pr-0.5">
              <VisualTemplateLibrary
                hasBackgroundImage={hasBackgroundImage}
                onApplyTemplate={handleApplyTemplate}
              />
            </div>
          )}
        </Card>

        {/* Center: Fabric Canvas Stage */}
        <Card className="min-w-0 p-3 sm:p-4">
          <div
            ref={stageWrapRef}
            className="flex min-h-[280px] max-h-[72vh] w-full items-center justify-center overflow-auto rounded-lg border border-border bg-surface-subtle p-3"
          >
            <div className="shrink-0 overflow-hidden rounded shadow-sm ring-1 ring-border">
              <canvas ref={canvasElRef} />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Tip: Double-click text to edit, drag handles to resize/rotate, or use Arrow keys to nudge.
            </span>
            <span className="tabular-nums">
              {dims.width} × {dims.height} px · {Math.round(zoomLevel * 100)}%
            </span>
          </div>
        </Card>

        {/* Right Panel: Selected Layer Inspector or Canvas Backdrop */}
        <Card className="p-4 space-y-4">
          {selectedProps ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {selectedProps.layerName}
                  </p>
                  <p className="text-[11px] text-subtle-foreground">
                    Layer properties
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveLayerOrder("up")}
                    title="Bring forward"
                    aria-label="Bring layer forward"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-border bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground cursor-pointer"
                  >
                    <ArrowUp size={13} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveLayerOrder("down")}
                    title="Send backward"
                    aria-label="Send layer backward"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-border bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground cursor-pointer"
                  >
                    <ArrowDown size={13} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={duplicateSelected}
                    title="Duplicate layer"
                    aria-label="Duplicate layer"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-border bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground cursor-pointer"
                  >
                    <Copy size={13} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteLayerById()}
                    title="Delete layer"
                    aria-label="Delete selected layer"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-border bg-surface text-danger hover:bg-danger-bg cursor-pointer"
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {selectedProps.isText && (
                <>
                  <div>
                    <label
                      htmlFor="inspector-text-content"
                      className="mb-1 block text-xs font-medium text-foreground"
                    >
                      Text
                    </label>
                    <textarea
                      id="inspector-text-content"
                      rows={2}
                      value={selectedProps.text}
                      onChange={(e) =>
                        updateActiveObject({ text: e.target.value })
                      }
                      className="w-full rounded-[var(--radius-md)] border border-control-border bg-surface px-2.5 py-2 text-xs text-foreground focus-visible:outline-2"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="inspector-font-family"
                      className="mb-1 block text-xs font-medium text-foreground"
                    >
                      Font family
                    </label>
                    <select
                      id="inspector-font-family"
                      value={selectedProps.fontFamily}
                      onChange={(e) =>
                        updateActiveObject({ fontFamily: e.target.value })
                      }
                      className="h-9 w-full rounded-[var(--radius-md)] border border-control-border bg-surface px-2.5 text-xs text-foreground focus-visible:outline-2 cursor-pointer"
                    >
                      {FONT_FAMILIES.map((ff) => (
                        <option key={ff} value={ff}>
                          {ff.split(",")[0].replace(/'/g, "")}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <label
                        htmlFor="inspector-font-size"
                        className="font-medium text-foreground"
                      >
                        Size
                      </label>
                      <span className="tabular-nums text-muted-foreground">
                        {selectedProps.fontSize}px
                      </span>
                    </div>
                    <input
                      id="inspector-font-size"
                      type="range"
                      min="18"
                      max="180"
                      step="2"
                      value={selectedProps.fontSize}
                      onChange={(e) =>
                        updateActiveObject({ fontSize: Number(e.target.value) })
                      }
                      className="w-full accent-foreground cursor-pointer"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveObject({
                          fontWeight:
                            selectedProps.fontWeight === "bold"
                              ? "normal"
                              : "bold",
                        })
                      }
                      aria-label="Toggle bold"
                      aria-pressed={selectedProps.fontWeight === "bold"}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border text-xs cursor-pointer ${
                        selectedProps.fontWeight === "bold"
                          ? "border-foreground bg-primary text-primary-foreground"
                          : "border-border bg-surface text-foreground hover:bg-surface-hover"
                      }`}
                    >
                      <Bold size={14} aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        updateActiveObject({
                          fontStyle:
                            selectedProps.fontStyle === "italic"
                              ? "normal"
                              : "italic",
                        })
                      }
                      aria-label="Toggle italic"
                      aria-pressed={selectedProps.fontStyle === "italic"}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border text-xs cursor-pointer ${
                        selectedProps.fontStyle === "italic"
                          ? "border-foreground bg-primary text-primary-foreground"
                          : "border-border bg-surface text-foreground hover:bg-surface-hover"
                      }`}
                    >
                      <Italic size={14} aria-hidden="true" />
                    </button>

                    <div className="ml-auto flex items-center gap-1">
                      {[
                        { id: "left", icon: AlignLeft },
                        { id: "center", icon: AlignCenter },
                        { id: "right", icon: AlignRight },
                      ].map((al) => {
                        const AlignIcon = al.icon;
                        const active = selectedProps.textAlign === al.id;
                        return (
                          <button
                            key={al.id}
                            type="button"
                            onClick={() =>
                              updateActiveObject({ textAlign: al.id })
                            }
                            aria-label={`Align ${al.id}`}
                            aria-pressed={active}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border cursor-pointer ${
                              active
                                ? "border-foreground bg-primary text-primary-foreground"
                                : "border-border bg-surface text-foreground hover:bg-surface-hover"
                            }`}
                          >
                            <AlignIcon size={14} aria-hidden="true" />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-foreground">
                      Drop shadow
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveObject({
                          hasShadow: !selectedProps.hasShadow,
                        })
                      }
                      aria-pressed={selectedProps.hasShadow}
                      className={`rounded-[var(--radius-sm)] border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        selectedProps.hasShadow
                          ? "border-foreground bg-primary text-primary-foreground"
                          : "border-border bg-surface text-muted-foreground hover:bg-surface-hover"
                      }`}
                    >
                      {selectedProps.hasShadow ? "On" : "Off"}
                    </button>
                  </div>
                </>
              )}

              {(selectedProps.isText || selectedProps.isShape) && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="inspector-fill"
                      className="mb-1 block text-xs font-medium text-foreground"
                    >
                      Fill color
                    </label>
                    <input
                      id="inspector-fill"
                      type="color"
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(selectedProps.fill)
                          ? selectedProps.fill
                          : "#ffffff"
                      }
                      onChange={(e) =>
                        updateActiveObject({ fill: e.target.value })
                      }
                      className="h-9 w-full rounded-[var(--radius-md)] border border-control-border bg-surface p-1 cursor-pointer"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="inspector-stroke"
                      className="mb-1 block text-xs font-medium text-foreground"
                    >
                      Outline color
                    </label>
                    <input
                      id="inspector-stroke"
                      type="color"
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(selectedProps.stroke)
                          ? selectedProps.stroke
                          : "#000000"
                      }
                      onChange={(e) =>
                        updateActiveObject({ stroke: e.target.value })
                      }
                      className="h-9 w-full rounded-[var(--radius-md)] border border-control-border bg-surface p-1 cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {(selectedProps.isText || selectedProps.isShape) && (
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label
                      htmlFor="inspector-stroke-width"
                      className="font-medium text-foreground"
                    >
                      Outline width
                    </label>
                    <span className="tabular-nums text-muted-foreground">
                      {selectedProps.strokeWidth}px
                    </span>
                  </div>
                  <input
                    id="inspector-stroke-width"
                    type="range"
                    min="0"
                    max="12"
                    step="1"
                    value={selectedProps.strokeWidth}
                    onChange={(e) =>
                      updateActiveObject({
                        strokeWidth: Number(e.target.value),
                      })
                    }
                    className="w-full accent-foreground cursor-pointer"
                  />
                </div>
              )}

              {selectedProps.isRect && (
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label
                      htmlFor="inspector-radius"
                      className="font-medium text-foreground"
                    >
                      Corner radius
                    </label>
                    <span className="tabular-nums text-muted-foreground">
                      {selectedProps.rx}px
                    </span>
                  </div>
                  <input
                    id="inspector-radius"
                    type="range"
                    min="0"
                    max="60"
                    step="2"
                    value={selectedProps.rx}
                    onChange={(e) =>
                      updateActiveObject({ rx: Number(e.target.value) })
                    }
                    className="w-full accent-foreground cursor-pointer"
                  />
                </div>
              )}

              {selectedProps.isImage && (
                <div className="space-y-2 border-t border-border pt-3">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => replaceFileInputRef.current?.click()}
                    className="w-full"
                  >
                    <RefreshCw size={14} strokeWidth={1.75} aria-hidden="true" />
                    <span>Replace image</span>
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleOpenBgRemover}
                    className="w-full"
                  >
                    <Eraser size={14} strokeWidth={1.75} aria-hidden="true" />
                    <span>Remove background</span>
                  </Button>
                </div>
              )}

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <label
                    htmlFor="inspector-rotation"
                    className="font-medium text-foreground"
                  >
                    Rotation
                  </label>
                  <span className="tabular-nums text-muted-foreground">
                    {selectedProps.angle ?? 0}°
                  </span>
                </div>
                <input
                  id="inspector-rotation"
                  type="range"
                  min="-180"
                  max="180"
                  step="1"
                  value={selectedProps.angle ?? 0}
                  onChange={(e) =>
                    updateActiveObject({ angle: Number(e.target.value) })
                  }
                  className="w-full accent-foreground cursor-pointer"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <label
                    htmlFor="inspector-opacity"
                    className="font-medium text-foreground"
                  >
                    Opacity
                  </label>
                  <span className="tabular-nums text-muted-foreground">
                    {Math.round(selectedProps.opacity * 100)}%
                  </span>
                </div>
                <input
                  id="inspector-opacity"
                  type="range"
                  min="0.1"
                  max="1"
                  step="0.05"
                  value={selectedProps.opacity}
                  onChange={(e) =>
                    updateActiveObject({ opacity: Number(e.target.value) })
                  }
                  className="w-full accent-foreground cursor-pointer"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="border-b border-border pb-3">
                <p className="text-xs font-semibold text-foreground">
                  Canvas backdrop
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Select a layer on the canvas to edit its properties, or adjust the backdrop below.
                </p>
              </div>

              <div>
                <label
                  htmlFor="canvas-bg-color"
                  className="mb-1.5 block text-xs font-medium text-foreground"
                >
                  Background color
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {BG_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => handleBackgroundColorChange(swatch)}
                      aria-label={`Set background color ${swatch}`}
                      className={`h-7 w-7 rounded-[var(--radius-sm)] border cursor-pointer ${
                        backgroundColor === swatch
                          ? "border-foreground ring-2 ring-focus-ring"
                          : "border-border"
                      }`}
                      style={{ backgroundColor: swatch }}
                    />
                  ))}
                  <input
                    id="canvas-bg-color"
                    type="color"
                    value={backgroundColor}
                    onChange={(e) =>
                      handleBackgroundColorChange(e.target.value)
                    }
                    aria-label="Custom background color"
                    className="h-7 w-9 rounded-[var(--radius-sm)] border border-control-border bg-surface p-0.5 cursor-pointer"
                  />
                </div>
              </div>

              <div className="space-y-2 border-t border-border pt-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Palette size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Brand Kit</span>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleApplyBrandStyle}
                    className="justify-start text-xs"
                  >
                    Apply brand style &amp; accent
                  </Button>
                  {brandKit?.logoDataUrl && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        placeImageLayer(brandKit.logoDataUrl, {
                          asBackground: false,
                        })
                      }
                      className="justify-start text-xs"
                    >
                      Insert brand logo watermark
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* History Image Picker Modal */}
      {historyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0"
            style={{ backgroundColor: "var(--overlay)" }}
            onClick={() => setHistoryModalOpen(false)}
            aria-hidden="true"
          />
          <Card className="relative z-10 max-h-[85vh] w-full max-w-2xl overflow-y-auto bg-surface-raised p-5">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <h3 className="text-base font-semibold text-foreground">
                  Import from Thumbnail History
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Choose an existing AI thumbnail to use as canvas background or foreground overlay.
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setHistoryModalOpen(false)}
              >
                Close
              </Button>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <Button
                variant={historyPickMode === "background" ? "primary" : "secondary"}
                size="sm"
                onClick={() => setHistoryPickMode("background")}
              >
                Set as Background
              </Button>
              <Button
                variant={historyPickMode === "overlay" ? "primary" : "secondary"}
                size="sm"
                onClick={() => setHistoryPickMode("overlay")}
              >
                Add as Image Layer
              </Button>
            </div>

            {history.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No generated thumbnails found in history yet.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {history.map((item) => (
                  <button
                    key={item._id}
                    type="button"
                    onClick={async () => {
                      setHistoryModalOpen(false);
                      await placeImageLayer(item.imageUrl, {
                        asBackground: historyPickMode === "background",
                        promptTitle: item.originalPrompt,
                      });
                    }}
                    className="overflow-hidden rounded-lg border border-border bg-surface text-left transition-colors hover:border-control-border cursor-pointer"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.originalPrompt || "AI thumbnail"}
                      loading="lazy"
                      className="aspect-video w-full object-cover"
                    />
                    <p className="truncate px-3 py-2 text-xs font-medium text-foreground">
                      {item.originalPrompt}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      <YouTubePreviewModal
        key={ytPreviewOpen ? ytPreviewUrl : "closed"}
        open={ytPreviewOpen}
        onClose={() => setYtPreviewOpen(false)}
        previewDataUrl={ytPreviewUrl}
        channelName={brandKit?.channelName || user?.name || "PNG Studios Creator"}
      />

      <BackgroundRemoverDialog
        open={bgRemoverOpen}
        onClose={() => setBgRemoverOpen(false)}
        sourceUrl={bgRemoverSourceUrl}
        onApply={handleApplyBgCutout}
      />

      <ExportOptionsDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        dimensions={dims}
        onExport={handleExport}
      />
    </div>
  );
};

export default ThumbnailEditor;
