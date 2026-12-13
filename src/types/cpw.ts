export type Platform = 'shopee' | 'tiktok' | 'lazada' | 'manual';

export type ProductCategory =
  | 'ao_thun'
  | 'quan_jean'
  | 'ao_khoac'
  | 'giay_sneaker'
  | 'tui_xach'
  | 'khac';

export type ReviewGroup = 'quality' | 'shipping' | 'service' | 'other';

export interface RawReview {
  id: string;
  stars: 1 | 2 | 3 | 4 | 5;
  text: string;
  date: string;
}

export interface KeywordRule {
  id: string;
  label: string;
  group: ReviewGroup;
  patterns: string[];
}

export interface KeywordStat {
  id: string;
  label: string;
  group: ReviewGroup;
  count: number; // n
  totalReviews: number; // N
  percentage: number; // (n / N) * 100 (BR2)
  examples: string[];
}

export type ConfidenceLevel = 'high' | 'medium' | 'insufficient';

export interface AnalysisResult {
  totalReviews: number; // N
  lowStarCount: number;
  analyzedLowStarCount: number;
  confidence: ConfidenceLevel;
  conclusionHidden: boolean; // FR-07: hide conclusion when N < 20
  sampleThreshold: number;
  qualityStats: KeywordStat[];
  shippingStats: KeywordStat[];
  serviceStats: KeywordStat[];
  neutralSummary: string; // BR5: neutral wording
  qualityIssueRate: number; // % of total reviews mentioning quality issues
}

export type AlternativeSource = 'curated' | 'affiliate' | 'sponsored';

export interface AlternativeProduct {
  id: string;
  name: string;
  brand: string;
  brandType: 'local_brand' | 'secondhand' | 'durable_basic';
  location: string;
  category: ProductCategory;
  price: number;
  estimatedWears: number;
  materialNote: string;
  imageConditionNote: string; // FR-18
  source: AlternativeSource; // FR-16, BR4
  url: string;
}

export interface ScannedProduct {
  id: string;
  url: string;
  platform: Platform;
  title: string;
  shopName: string;
  price: number;
  category: ProductCategory;
  totalReviews: number; // N
  lowStarCount: number;
  reviews: RawReview[];
  cachedAt: string;
  isFromFallback?: boolean;
  imageConditionNote?: string;
}

export interface CPWInput {
  price: number;
  laundryAndRepairFee: number;
  resaleValue: number;
  expectedWears: number;
}

export type DecisionType = 'buy' | 'cart_24h' | 'skip';

export interface PostPurchaseFeedback {
  rating: number;
  actualWears: number;
  comment: string;
  hasPurchaseProof: boolean;
  submittedAt: string;
  status: 'pending_review' | 'approved';
}

export interface SavedReport {
  id: string;
  product: ScannedProduct;
  analysis: AnalysisResult;
  cpwInput: CPWInput;
  cpwValue: number;
  decision?: DecisionType;
  savedAt: string;
  remindAt?: string;
  postPurchaseFeedback?: PostPurchaseFeedback;
}

export interface CategoryDefault {
  category: ProductCategory;
  label: string;
  defaultWears: number;
  defaultLaundryFee: number;
  defaultResaleValue: number;
  wearHint: string;
}
