/**
 * The spam filter from the chapter 4 project (content/chapters/classification/project.mdx):
 * logistic regression on a 24-word bag of words, trained with the project's own solution
 * (lr 0.5, 500 epochs on 300 messages). Weights rounded to 4 decimals.
 *
 * On the 100 test messages it never saw (34 spam), at a threshold of 0.5:
 * 28 spam caught, 3 false alarms, 6 missed, 63 let through: 91 of 100 right.
 */

export const VOCAB = ["free", "win", "won", "claim", "prize", "cash", "now", "click", "offer", "urgent", "call", "today", "reply", "verify", "account", "deal", "your", "you", "thanks", "meeting", "lunch", "see", "tomorrow", "home"] as const;

export const WEIGHTS: readonly number[] = [0.4839, 1.815, 0.285, 2.1061, 0.3453, 1.5921, 2.3095, 1.7408, 0.9108, 0.3414, 0.5218, -0.4743, 2.666, 0.3414, 1.5777, 1.3792, 1.7581, -2.0574, -0.1663, -1.2246, -0.2704, -0.4999, -0.936, -0.4698];
export const BIAS = -2.1988;

export const TEST_RESULT = { messages: 100, spam: 34, caught: 28, falseAlarms: 3, missed: 6, right: 91 };

/** Messages from the test set (never seen in training), with their true label. */
export const EXAMPLES: readonly { text: string; spam: boolean }[] = [
  { text: "urgent your account is locked verify now at secure-login.io", spam: true }, // p = 0.984
  { text: "are you free for lunch this weekend", spam: false }, // p = 0.017
  { text: "win a cruise text win to 80085 now", spam: true }, // p = 0.977
  { text: "click the link i sent for the report now", spam: false }, // p = 0.864
  { text: "your bank account needs attention reply today", spam: true }, // p = 0.965
  { text: "running late see you at noon", spam: false }, // p = 0.009
  { text: "hi priya it has been ages call me now on this number please", spam: true }, // p = 0.653
  { text: "free tickets from work for the gig on friday want one", spam: false }, // p = 0.153
  { text: "your parcel is waiting pay the fee at dhl-track.co", spam: true }, // p = 0.392
  { text: "you won the office quiz well done sam", spam: false }, // p = 0.019
  { text: "congratulations you have won a iphone click win-now.co to claim", spam: true }, // p = 0.982
  { text: "can you send me the slides before the meeting", spam: false }, // p = 0.004
];
