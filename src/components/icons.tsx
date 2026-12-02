/**
 * Set de iconițe Kalvin — Phosphor duotone (mai rafinat decât linia standard).
 * API compatibil cu ce folosea aplicația: size, color, strokeWidth, fill, className, style.
 */
import type { CSSProperties } from 'react';
import {
  AirplaneTilt as PAirplaneTilt, Archive as PArchive, ArrowCounterClockwise as PArrowCounterClockwise, ArrowLeft as PArrowLeft, ArrowRight as PArrowRight, ArrowUp as PArrowUp, ArrowsClockwise as PArrowsClockwise, Baby as PBaby, Barbell as PBarbell, Bed as PBed, Bicycle as PBicycle, BookOpen as PBookOpen, Brain as PBrain, Briefcase as PBriefcase, CalendarBlank as PCalendarBlank, CalendarCheck as PCalendarCheck, CalendarDots as PCalendarDots, CalendarPlus as PCalendarPlus, CalendarStar as PCalendarStar, Camera as PCamera, Car as PCar, CaretLeft as PCaretLeft, CaretRight as PCaretRight, ChartBar as PChartBar, ChartLineUp as PChartLineUp, Check as PCheck, CheckCircle as PCheckCircle, CheckSquare as PCheckSquare, CircleNotch as PCircleNotch, Clock as PClock, ClockCountdown as PClockCountdown, Cloud as PCloud, CloudSlash as PCloudSlash, Code as PCode, Coffee as PCoffee, Couch as PCouch, Crosshair as PCrosshair, DeviceMobile as PDeviceMobile, Dog as PDog, DotsThree as PDotsThree, DownloadSimple as PDownloadSimple, Drop as PDrop, EnvelopeSimple as PEnvelopeSimple, Eye as PEye, EyeSlash as PEyeSlash, Fire as PFire, Flag as PFlag, FolderOpen as PFolderOpen, FolderPlus as PFolderPlus, FolderSimple as PFolderSimple, Footprints as PFootprints, ForkKnife as PForkKnife, GameController as PGameController, Gauge as PGauge, Globe as PGlobe, GraduationCap as PGraduationCap, Heart as PHeart, HourglassMedium as PHourglassMedium, House as PHouse, Image as PImage, Kanban as PKanban, Laptop as PLaptop, Leaf as PLeaf, Lightning as PLightning, ListBullets as PListBullets, ListChecks as PListChecks, Lock as PLock, Megaphone as PMegaphone, Minus as PMinus, Moon as PMoon, Mountains as PMountains, MusicNotes as PMusicNotes, OrangeSlice as POrangeSlice, Palette as PPalette, Pause as PPause, PenNib as PPenNib, Percent as PPercent, Pill as PPill, Play as PPlay, Plus as PPlus, Prohibit as PProhibit, Pulse as PPulse, RadioButton as PRadioButton, Repeat as PRepeat, RocketLaunch as PRocketLaunch, Rows as PRows, ShoppingCart as PShoppingCart, SignOut as PSignOut, SkipForward as PSkipForward, Sliders as PSliders, SlidersHorizontal as PSlidersHorizontal, Smiley as PSmiley, Sparkle as PSparkle, Square as PSquare, Star as PStar, Sun as PSun, SunHorizon as PSunHorizon, Tag as PTag, Target as PTarget, TextAlignLeft as PTextAlignLeft, Timer as PTimer, Trash as PTrash, Tray as PTray, TrendDown as PTrendDown, TrendUp as PTrendUp, Trophy as PTrophy, UploadSimple as PUploadSimple, User as PUser, UserCircle as PUserCircle, Users as PUsers, Wallet as PWallet, Warning as PWarning, WarningCircle as PWarningCircle, X as PX,
  CaretDown as PCaretDown,
  PencilSimple as PPencilSimple,
  ArrowDown as PArrowDown,
  Microphone as PMicrophone, Stop as PStop, Lightbulb as PLightbulb, Notebook as PNotebook, NotePencil as PNotePencil, ChatCircleDots as PChatCircleDots,
  PushPin as PPushPin, Waveform as PWaveform, MagnifyingGlass as PMagnifyingGlass, Heartbeat as PHeartbeat,
} from '@phosphor-icons/react';
import type { Icon as PIcon } from '@phosphor-icons/react';

export interface IconProps {
  size?: number | string;
  color?: string;
  strokeWidth?: number;
  fill?: string;
  className?: string;
  style?: CSSProperties;
  'aria-hidden'?: boolean;
}
export type LucideProps = IconProps;

function make(C: PIcon, line = false) {
  const Comp = ({ size = 20, color = 'currentColor', strokeWidth, fill, className, style }: IconProps) => {
    const solid = fill && fill !== 'none';
    const weight = solid ? 'fill' : line ? ((strokeWidth ?? 2) >= 2.6 ? 'bold' : 'regular') : (strokeWidth ?? 2) >= 2.6 ? 'bold' : 'duotone';
    // a doua variantă (plină / groasă) apare doar în interiorul tile-urilor de iconițe (vezi .ic-t în CSS)
    const tile = solid ? 'fill' : line ? 'bold' : 'fill';
    return (
      <>
        <C size={size} color={color} weight={weight} className={className ? `ic-n ${className}` : 'ic-n'} style={style} aria-hidden />
        <C size={size} color={color} weight={tile} className={className ? `ic-t ${className}` : 'ic-t'} style={style} aria-hidden />
      </>
    );
  };
  return Comp;
}

export const Activity = make(PPulse);
export const AlertCircle = make(PWarningCircle);
export const AlertTriangle = make(PWarning);
export const AlignLeft = make(PTextAlignLeft, true);
export const Apple = make(POrangeSlice);
export const Archive = make(PArchive);
export const ArrowLeft = make(PArrowLeft, true);
export const ArrowRight = make(PArrowRight, true);
export const ArrowUp = make(PArrowUp, true);
export const Baby = make(PBaby);
export const Ban = make(PProhibit);
export const BarChart3 = make(PChartBar);
export const Bed = make(PBed);
export const Bike = make(PBicycle);
export const Book = make(PBookOpen);
export const Brain = make(PBrain);
export const Briefcase = make(PBriefcase);
export const Calendar = make(PCalendarBlank);
export const CalendarArrowUp = make(PCalendarPlus);
export const CalendarClock = make(PCalendarCheck);
export const CalendarDays = make(PCalendarDots);
export const CalendarRange = make(PCalendarStar);
export const Camera = make(PCamera);
export const Car = make(PCar);
export const Check = make(PCheck, true);
export const CheckCircle2 = make(PCheckCircle);
export const ChevronLeft = make(PCaretLeft, true);
export const ChevronRight = make(PCaretRight, true);
export const CircleDot = make(PRadioButton);
export const Clock = make(PClock);
export const Cloud = make(PCloud);
export const CloudOff = make(PCloudSlash);
export const Code = make(PCode);
export const Coffee = make(PCoffee);
export const Dog = make(PDog);
export const Download = make(PDownloadSimple);
export const Droplet = make(PDrop);
export const Dumbbell = make(PBarbell);
export const Eye = make(PEye);
export const EyeOff = make(PEyeSlash);
export const Flag = make(PFlag);
export const Flame = make(PFire);
export const Folder = make(PFolderSimple);
export const FolderKanban = make(PKanban);
export const FolderPlus = make(PFolderPlus);
export const Footprints = make(PFootprints);
export const Gamepad2 = make(PGameController);
export const Gauge = make(PGauge);
export const Globe = make(PGlobe);
export const GraduationCap = make(PGraduationCap);
export const Heart = make(PHeart);
export const Home = make(PHouse);
export const Hourglass = make(PHourglassMedium);
export const Inbox = make(PTray);
export const KanbanSquare = make(PKanban);
export const Laptop = make(PLaptop);
export const Leaf = make(PLeaf);
export const List = make(PListBullets, true);
export const ListChecks = make(PListChecks);
export const ListTodo = make(PCheckSquare);
export const Loader2 = make(PCircleNotch, true);
export const Lock = make(PLock);
export const LogOut = make(PSignOut);
export const Mail = make(PEnvelopeSimple);
export const Megaphone = make(PMegaphone);
export const Minus = make(PMinus, true);
export const Moon = make(PMoon);
export const MoreHorizontal = make(PDotsThree, true);
export const Mountain = make(PMountains);
export const Music = make(PMusicNotes);
export const Palette = make(PPalette);
export const Pause = make(PPause);
export const PenTool = make(PPenNib);
export const Percent = make(PPercent);
export const Pill = make(PPill);
export const Plane = make(PAirplaneTilt);
export const Play = make(PPlay);
export const Plus = make(PPlus, true);
export const RefreshCw = make(PArrowsClockwise, true);
export const Repeat = make(PRepeat, true);
export const Repeat2 = make(PRepeat, true);
export const Rocket = make(PRocketLaunch);
export const RotateCcw = make(PArrowCounterClockwise, true);
export const Settings2 = make(PSlidersHorizontal);
export const ShoppingCart = make(PShoppingCart);
export const SlidersHorizontal = make(PSliders);
export const Smartphone = make(PDeviceMobile);
export const Smile = make(PSmiley);
export const Sofa = make(PCouch);
export const Sparkles = make(PSparkle);
export const Square = make(PSquare);
export const Star = make(PStar);
export const Sun = make(PSun);
export const Sunrise = make(PSunHorizon);
export const Tag = make(PTag);
export const Target = make(PTarget);
export const Timer = make(PTimer);
export const Trash2 = make(PTrash);
export const TrendingDown = make(PTrendDown);
export const TrendingUp = make(PTrendUp);
export const Trophy = make(PTrophy);
export const Upload = make(PUploadSimple);
export const User = make(PUser);
export const Users = make(PUsers);
export const Utensils = make(PForkKnife);
export const Wallet = make(PWallet);
export const X = make(PX, true);
export const Zap = make(PLightning);
export const Crosshair = make(PCrosshair, true);
export const ClockCountdown = make(PClockCountdown);
export const UserCircle = make(PUserCircle);
export const Rows = make(PRows);
export const Image = make(PImage);
export const SkipForward = make(PSkipForward);
export const FolderOpen = make(PFolderOpen);
export const Fire = make(PFire);
export const ChartLine = make(PChartLineUp);
export const Kalendar = make(PCalendarDots);
export const CaretDown = make(PCaretDown, true);
export const FolderSimple = make(PFolderSimple);
export const Sparkle = make(PSparkle);
export const TrendUp = make(PTrendUp);
export const TrendDown = make(PTrendDown);
export const ArrowCounterClockwise = make(PArrowCounterClockwise, true);
export const PenNib = make(PPenNib);
export const CalendarBlank = make(PCalendarBlank);
export const PencilSimple = make(PPencilSimple);
export const CaretLeft = make(PCaretLeft, true);
export const CaretRight = make(PCaretRight, true);
export const ArrowDown = make(PArrowDown, true);
export const Microphone = make(PMicrophone);
export const StopIcon = make(PStop);
export const Lightbulb = make(PLightbulb);
export const Notebook = make(PNotebook);
export const NotePencil = make(PNotePencil);
export const ChatDots = make(PChatCircleDots);
export const PushPin = make(PPushPin);
export const Waveform = make(PWaveform, true);
export const Search = make(PMagnifyingGlass, true);
export const Heartbeat = make(PHeartbeat);
