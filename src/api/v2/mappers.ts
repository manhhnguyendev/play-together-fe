import type {
  ApiListResponse,
  ApiResponse,
  CharityModel,
  ChatModel,
  GameOfUserModel,
  GamesModel,
  GetAllUserModel,
  HobbiesModel,
  ImageModel,
  MomoModel,
  NotificationModel,
  OnlineHourModel,
  OrderModel,
  OrderUserModel,
  PlayerModel,
  RankModel,
  RatingModel,
  RatingOrderModel,
  ReportOrderModel,
  ResultRecommendModel,
  SearchHistoryModel,
  SystemFeedbackDetailModel,
  SystemFeedbackModel,
  TransactionModel,
  UnActiveBalanceModel,
  UserBalanceModel,
  UserModel,
  UserServiceModel,
} from '@/api/types';
import type {
  CharityView,
  ChatMessageView,
  FeedbackStatus,
  FeedbackType,
  GameView,
  LedgerEntry,
  LedgerType,
  MyFeedbackView,
  NotificationView,
  OrderStatus,
  OrderView,
  Paginated,
  RankView,
  RatingView,
  RecommendationView,
  ReportView,
  SearchHistoryItem,
  UserProfile,
  UserSkill,
  UserStatus,
  UserSummary,
  WalletSummary,
} from './types';
import { gridAvatarUrl, resolveAssetUrl } from '@/lib/assets';

export const ZERO_DATE = '0001-01-01T00:00:00.000Z';

export const legacyResponse = <T>(content: T): ApiResponse<T> => ({
  content,
  isSuccess: true,
  responseTime: new Date().toISOString(),
});

export const legacyList = <W, T>(
  page: Paginated<W>,
  map: (item: W) => T,
): ApiListResponse<T> => {
  const { meta } = page;
  return {
    currentPage: meta.page,
    totalPages: meta.totalPages,
    pageSize: meta.pageSize,
    totalCount: meta.total,
    hasPrevious: meta.page > 1,
    hasNext: meta.page < meta.totalPages,
    content: page.items.map(map),
    isSuccess: true,
    responseTime: new Date().toISOString(),
  };
};

export const legacyArray = <W, T>(
  items: W[],
  map: (item: W) => T,
): ApiListResponse<T> => ({
  currentPage: 1,
  totalPages: 1,
  pageSize: items.length,
  totalCount: items.length,
  hasPrevious: false,
  hasNext: false,
  content: items.map(map),
  isSuccess: true,
  responseTime: new Date().toISOString(),
});

const USER_STATUS_LABELS: Record<UserStatus, string> = {
  ONLINE: 'Online',
  OFFLINE: 'Offline',
  BUSY: 'Hiring',
  MAINTAIN: 'Maintain',
};

export const toLegacyUserStatus = (status?: string | null): string =>
  (status && USER_STATUS_LABELS[status as UserStatus]) || status || '';

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PROPOSED: 'Processing',
  SCHEDULED: 'Scheduled',
  LIVE: 'Starting',
  DISPUTED: 'Disputed',
  ENDED_EARLY: 'Finish',
  SETTLED: 'Finish',
  CLOSED: 'Cancel',
};

/**
 * The API used to encode these outcomes in the status itself. It now reports a
 * lifecycle stage plus a separate reason, so the legacy screens — which had a
 * distinct label and colour for each outcome — keep working without ten screens
 * having to learn about the split.
 */
const CLOSED_LABEL_BY_REASON: Record<string, string> = {
  REJECTED_BY_PLAYER: 'Reject',
  CANCELLED_BY_HIRER: 'Cancel',
  EXPIRED: 'OverTime',
  INTERRUPTED_BY_ADMIN: 'Interrupt',
};

const ENDED_EARLY_LABEL_BY_PARTY: Record<string, string> = {
  HIRER: 'Hirer Finish Soon',
  PLAYER: 'Player Finish Soon',
};

export const toLegacyOrderStatus = (
  status: OrderStatus,
  detail?: Pick<OrderView, 'closeReason' | 'endedEarlyBy'>,
): string => {
  if (status === 'CLOSED') {
    return CLOSED_LABEL_BY_REASON[detail?.closeReason ?? ''] ?? 'Cancel';
  }
  if (status === 'ENDED_EARLY') {
    return ENDED_EARLY_LABEL_BY_PARTY[detail?.endedEarlyBy ?? ''] ?? 'Finish';
  }
  return ORDER_STATUS_LABELS[status] ?? status;
};

const ORDER_STATUS_WIRE: Record<string, OrderStatus> = {
  Processing: 'PROPOSED',
  Scheduled: 'SCHEDULED',
  Starting: 'LIVE',
  Disputed: 'DISPUTED',
  Finish: 'SETTLED',
  Complete: 'SETTLED',
  Cancel: 'CLOSED',
  Reject: 'CLOSED',
  OverTime: 'CLOSED',
  Interrupt: 'CLOSED',
  'Hirer Finish Soon': 'ENDED_EARLY',
  'Player Finish Soon': 'ENDED_EARLY',
};

export const toWireOrderStatus = (status?: string | null): OrderStatus | undefined => {
  if (!status) return undefined;
  return ORDER_STATUS_WIRE[status] ?? (status as OrderStatus);
};

export const toLegacyUserSummary = (user: UserSummary): GetAllUserModel => ({
  id: user.id,
  avatar: gridAvatarUrl(user.avatarThumbUrl, user.avatarUrl),
  name: user.name,
  isPlayer: user.isPlayer,
  rate: user.rating,
  numOfRate: user.ratingCount,
  status: toLegacyUserStatus(user.status),
  pricePerHour: user.pricePerHour,
  createdDate: user.createdAt,
});

export const toLegacyOrderUser = (user: UserSummary): OrderUserModel => ({
  id: user.id,
  name: user.name,
  email: user.email ?? '',
  avatar: gridAvatarUrl(user.avatarThumbUrl, user.avatarUrl),
  isActive: user.isActive,
  isPlayer: user.isPlayer,
  status: toLegacyUserStatus(user.status),
});

export const toLegacyUserBalance = (
  wallet: Pick<WalletSummary, 'walletId' | 'availableBalance' | 'pendingBalance'>,
): UserBalanceModel => ({
  id: wallet.walletId,
  balance: wallet.availableBalance + wallet.pendingBalance,
  activeBalance: wallet.availableBalance,
});

export const toLegacyUserProfile = (
  profile: UserProfile,
  wallet?: WalletSummary,
): UserModel => ({
  id: profile.id,
  avatar: gridAvatarUrl(profile.avatarThumbUrl, profile.avatarUrl),
  name: profile.name,
  isPlayer: profile.isPlayer,
  dateOfBirth: profile.dateOfBirth ?? '',
  city: profile.city ?? '',
  gender: profile.gender === 'MALE',
  email: profile.email ?? '',
  images: profile.images.map<ImageModel>((image) => ({
    id: image.id,
    imageLink: resolveAssetUrl(image.url),
    thumbLink: image.thumbUrl ? resolveAssetUrl(image.thumbUrl) : null,
  })),
  description: profile.bio ?? '',
  userBalance: wallet
    ? toLegacyUserBalance(wallet)
    : { id: '', balance: 0, activeBalance: 0 },
  status: toLegacyUserStatus(profile.status),
  isActive: profile.isActive,
  hasSkills: profile.skills.length > 0,
  rate: profile.rating,
  numOfRate: profile.ratingCount,
  numOfOrder: profile.ordersCount,
  numOfFinishedOrder: profile.completedOrdersCount,
  totalTimeOrder: profile.totalHours,
  numOfFinishOnTime: profile.onTimeCount,
  behaviorPoint: {
    id: profile.id,
    point: profile.behavior.points,
    satisfiedPoint: profile.behavior.satisfaction,
  },
});

export const toLegacyPlayer = (profile: UserProfile): PlayerModel => ({
  id: profile.id,
  avatar: gridAvatarUrl(profile.avatarThumbUrl, profile.avatarUrl),
  name: profile.name,
  isPlayer: profile.isPlayer,
  dateOfBirth: profile.dateOfBirth ?? '',
  city: profile.city ?? '',
  gender: profile.gender === 'MALE',
  email: profile.email ?? '',
  images: profile.images.map<ImageModel>((image) => ({
    id: image.id,
    imageLink: resolveAssetUrl(image.url),
    thumbLink: image.thumbUrl ? resolveAssetUrl(image.thumbUrl) : null,
  })),
  description: profile.bio ?? '',
  rate: profile.rating,
  numOfRate: profile.ratingCount,
  status: toLegacyUserStatus(profile.status),
  isActive: profile.isActive,
  pricePerHour: profile.pricePerHour,
  maxHourHire: profile.maxHoursPerHire,
  isBlockedByMe: profile.isBlockedByMe,
  canHire: profile.canHire,
});

export const toLegacyUserService = (profile: UserProfile): UserServiceModel => ({
  isPlayer: profile.isPlayer,
  pricePerHour: profile.pricePerHour,
  maxHourHire: profile.maxHoursPerHire,
});

export const toLegacyGame = (game: GameView): GamesModel => ({
  id: game.id,
  name: game.name,
  displayName: game.displayName ?? '',
  otherName: game.otherNames ?? '',
});

export const toLegacyRank = (rank: RankView): RankModel => ({
  id: rank.id,
  no: rank.no,
  name: rank.name,
});

export const toLegacyGameOfUser = (skill: UserSkill): GameOfUserModel => ({
  id: skill.id,
  gameId: skill.game.id,
  game: {
    id: skill.game.id,
    name: skill.game.name,
    displayName: skill.game.displayName ?? '',
    otherName: '',
  },
  rankId: skill.rank?.id ?? 'None',
  rank: skill.rank
    ? { id: skill.rank.id, no: skill.rank.no, name: skill.rank.name }
    : null,
});

export const toLegacyHobby = (
  hobby: { id: string; name: string; displayName: string | null },
  owner: Pick<UserSummary, 'id' | 'name' | 'avatarUrl' | 'avatarThumbUrl'>,
): HobbiesModel => ({
  id: hobby.id,
  user: {
    id: owner.id,
    name: owner.name,
    avatar: gridAvatarUrl(owner.avatarThumbUrl, owner.avatarUrl),
  },
  game: {
    name: hobby.name,
    displayName: hobby.displayName ?? '',
    otherName: '',
  },
});

export const toLegacyOnlineHour = (window: {
  id: string;
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
}): OnlineHourModel => ({
  id: window.id,
  fromHour: window.startMinute,
  toHour: window.endMinute,
  dayInWeek: window.dayOfWeek === 7 ? 8 : window.dayOfWeek + 1,
});

export const toLegacyOrder = (order: OrderView): OrderModel => {
  const feeRatio = order.feeBps / 10_000;
  const finalPrices =
    order.playerPayout ??
    order.totalPrice - Math.round(order.totalPrice * feeRatio);

  return {
    id: order.id,
    userId: order.hirer.id,
    user: toLegacyOrderUser(order.hirer),
    toUserId: order.player.id,
    toUser: toLegacyOrderUser(order.player),
    gameOfOrders: order.games.map((game, index) => ({
      id: `${order.id}-${game.id}-${index}`,
      gameId: game.id,
      game: { id: game.id, name: game.name },
    })),
    message: order.message,
    reason: order.reason,
    totalTimes: order.hours,
    totalPrices: order.totalPrice,
    finalPrices,
    playerPayout: order.playerPayout,
    settledAmount: order.settledAmount,
    refundedAmount: order.refundedAmount,
    escrowStatus: order.escrowStatus,
    status: toLegacyOrderStatus(order.status, order),
    timeStart: order.startsAt ?? ZERO_DATE,
    timeFinish: order.scheduledEndAt ?? ZERO_DATE,
    processExpired: order.respondBy,
    percentSub: feeRatio,
    disputeDeadlineAt: order.disputeDeadlineAt,
    canRate: order.canRate,
  };
};

export const toLegacyOrderRating = (rating: RatingView): RatingOrderModel => ({
  id: rating.id,
  comment: rating.comment ?? '',
  rate: rating.rate,
  isViolate: rating.violationStatus !== 'NONE',
  isActive: rating.isActive,
  createdDate: rating.createdAt,
});

export const toLegacyRating = (rating: RatingView): RatingModel => ({
  id: rating.id,
  user: rating.rater
    ? {
        id: rating.rater.id,
        name: rating.rater.name,
        avatar: gridAvatarUrl(rating.rater.avatarThumbUrl, rating.rater.avatarUrl),
      }
    : null,
  rate: rating.rate,
  createdDate: rating.createdAt,
  comment: rating.comment ?? '',
});

export const toLegacyReportOrder = (report: ReportView): ReportOrderModel => ({
  id: report.id,
  reportMessage: report.message,
  createdDate: report.createdAt,
});

export const toLegacyCharity = (charity: CharityView): CharityModel => ({
  id: charity.id,
  organizationName: charity.organizationName,
  avatar: gridAvatarUrl(charity.avatarThumbUrl, charity.avatarUrl),
  information: charity.information ?? '',
  address: charity.address ?? '',
  email: charity.email ?? '',
  phone: charity.phone ?? '',
  balance: charity.balance,
  isActive: charity.isActive,
  createdDate: charity.createdAt,
});

export const toLegacyNotification = (
  notification: NotificationView,
): NotificationModel => ({
  id: notification.id,
  title: notification.title,
  body: notification.body,
  createdDate: notification.createdAt,
  status: notification.status,
  referenceUrl: notification.referenceUrl ?? null,
});

export const toLegacyChat = (message: ChatMessageView): ChatModel => ({
  id: message.id,
  user: {
    id: message.senderId,
    name: '',
    email: '',
    avatar: '',
    isActive: true,
    isPlayer: false,
    status: '',
  },
  message: message.message,
  createdDate: message.createdAt,
  isActive: !message.isRecalled,
});

const LEDGER_TO_LEGACY_TYPE: Record<LedgerType, string> = {
  DEPOSIT: 'Deposit',
  WITHDRAWAL: 'Withdraw',
  ESCROW_HOLD: 'Order',
  ESCROW_RELEASE: 'Order',
  ESCROW_REFUND: 'Order - Refund',
  ORDER_EARNING: 'Order',
  PLATFORM_FEE: 'Order',
  DONATION: 'Donate',
  REPORT_REFUND: 'Report - Refund',
  MAINTENANCE_REFUND: 'Maintain - Refund',
  CHARITY_WITHDRAWAL: 'Withdraw',
  ADJUSTMENT: 'Report',
};

export const toLegacyTransaction = (entry: LedgerEntry): TransactionModel => ({
  id: entry.id,
  operation: entry.direction === 'CREDIT' ? 'Add' : 'Sub',
  money: Math.abs(entry.amount),
  typeOfTransaction:
    entry.type === 'ADJUSTMENT' && entry.direction === 'CREDIT'
      ? 'Adjustment'
      : LEDGER_TO_LEGACY_TYPE[entry.type],
  referenceTransactionId: entry.orderId ?? entry.transactionId,
  createdDate: entry.createdAt,
});

const FEEDBACK_TYPE_TO_LEGACY: Record<FeedbackType, string> = {
  BUG: 'SystemError',
  FEATURE: 'Suggest',
  COMPLAINT: 'Service',
  OTHER: 'Other',
};

const FEEDBACK_TYPE_TO_WIRE: Record<string, FeedbackType> = {
  SystemError: 'BUG',
  Suggest: 'FEATURE',
  Service: 'COMPLAINT',
  Other: 'OTHER',
};

export const toWireFeedbackType = (type: string): FeedbackType =>
  FEEDBACK_TYPE_TO_WIRE[type] ?? 'OTHER';

export const feedbackApproval = (status: FeedbackStatus): number =>
  status === 'APPROVED' ? 1 : status === 'REJECTED' ? 0 : -1;

export const toLegacyFeedback = (feedback: MyFeedbackView): SystemFeedbackModel => ({
  id: feedback.id,
  title: feedback.title,
  typeOfFeedback: FEEDBACK_TYPE_TO_LEGACY[feedback.type] ?? feedback.type,
  createdDate: feedback.createdAt,
  isApprove: feedbackApproval(feedback.status),
});

export const toLegacyFeedbackDetail = (
  feedback: MyFeedbackView,
): SystemFeedbackDetailModel => ({
  title: feedback.title,
  message: feedback.message,
  typeOfFeedback: FEEDBACK_TYPE_TO_LEGACY[feedback.type] ?? feedback.type,
  isApprove: feedbackApproval(feedback.status),
});

export const toLegacySearchHistory = (
  item: SearchHistoryItem,
): SearchHistoryModel => ({
  id: item.id,
  searchString: item.query,
});

export const toLegacyRecommendation = (
  recommendation: RecommendationView,
): ResultRecommendModel => ({
  score: String(recommendation.score),
  player: toLegacyUserSummary(recommendation.user),
});

export const toLegacyMomo = (deposit: {
  id: string;
  amount: number;
  paymentUrl: string;
  mock: boolean;
}): MomoModel => ({
  partnerCode: 'MOMO',
  orderId: deposit.id,
  requestId: deposit.id,
  amount: deposit.amount,
  responseTime: Date.now(),
  message: '',
  resultCode: 0,
  payUrl: deposit.paymentUrl,
  mock: deposit.mock,
});

export const toLegacyUnActiveBalance = (
  credit: WalletSummary['pendingCredits'][number],
): UnActiveBalanceModel => ({
  id: credit.id,
  money: credit.amount,
  isRelease: false,
  createdDate: '',
  dateActive: credit.availableAt,
});
