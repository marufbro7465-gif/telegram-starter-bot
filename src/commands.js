const { InlineKeyboard } = require("grammy");

const ADMIN_ID = 7287444906;

// Temporary data (bot restart হলে মুছে যাবে)
const balances = new Map();
const orders = new Map();
const payments = new Map();

let nextOrderId = 1;
let nextPaymentId = 1;

const services = [
  { id: "ig_followers", name: "Instagram Followers" },
  { id: "fb_followers", name: "Facebook Followers" },
  { id: "tt_followers", name: "TikTok Followers" },
];

function getBalance(id) {
  return balances.get(id) || 0;
}

function isAdmin(ctx) {
  return ctx.from && ctx.from.id === ADMIN_ID;
}

function mainMenu() {
  return new InlineKeyboard()
    .text("🛒 Buy Services", "buy")
    .row()
    .text("💰 My Balance", "balance")
    .row()
    .text("➕ Add Fund", "fund")
    .row()
    .text("📦 My Orders", "orders")
    .row()
    .text("☎️ Support", "support");
}

function registerCommands(bot) {

  // Start
  bot.command("start", async (ctx) => {
    await ctx.reply(
      "👋 Welcome to FUTURE SMM BOT!\n\nChoose an option below:",
      { reply_markup: mainMenu() }
    );
  });

  // Help
  bot.command("help", async (ctx) => {
    await ctx.reply(
      "Commands:\n" +
      "/start - Main menu\n" +
      "/help - Help\n" +
      "/id - Your Telegram ID\n" +
      "/order service_id link quantity\n" +
      "/payment method amount transaction_id"
    );
  });

  // ID
  bot.command("id", async (ctx) => {
    await ctx.reply(`Your Telegram ID: ${ctx.from.id}`);
  });

  // Menu buttons
  bot.on("callback_query:data", async (ctx) => {
    const data = ctx.callbackQuery.data;

    if (data === "buy") {
      const keyboard = new InlineKeyboard();

      services.forEach((service) => {
        keyboard.text(service.name, `service:${service.id}`).row();
      });

      await ctx.answerCallbackQuery();
      return ctx.editMessageText(
        "🛒 Select a service:",
        { reply_markup: keyboard }
      );
    }

    if (data.startsWith("service:")) {
      const serviceId = data.split(":")[1];
      const service = services.find(s => s.id === serviceId);

      await ctx.answerCallbackQuery();

      if (!service) {
        return ctx.reply("Service not found.");
      }

      return ctx.reply(
        `Selected: ${service.name}\n\n` +
        `Order দিতে এইভাবে লিখুন:\n` +
        `/order ${service.id} profile_link quantity\n\n` +
        `Example:\n/order ${service.id} https://example.com/profile 100`
      );
    }

    if (data === "balance") {
      await ctx.answerCallbackQuery();
      return ctx.reply(
        `💰 Your balance: ${getBalance(ctx.from.id)} BDT`
      );
    }

    if (data === "fund") {
      await ctx.answerCallbackQuery();
      return ctx.reply(
        "➕ Add Fund\n\n" +
        "bKash অথবা Nagad দিয়ে পেমেন্ট করুন।\n\n" +
        "তারপর এইভাবে লিখুন:\n" +
        "/payment bKash 500 TRANSACTION_ID\n\n" +
        "এটি অ্যাডমিনের অনুমোদনের জন্য পাঠানো হবে।"
      );
    }

    if (data === "orders") {
      await ctx.answerCallbackQuery();

      const userOrders = [...orders.values()].filter(
        o => o.userId === ctx.from.id
      );

      if (userOrders.length === 0) {
        return ctx.reply("আপনার কোনো অর্ডার নেই।");
      }

      const message = userOrders.map(o =>
        `Order #${o.id}\nService: ${o.service}\nLink: ${o.link}\nQuantity: ${o.quantity}\nStatus: ${o.status}`
      ).join("\n\n");

      return ctx.reply(message);
    }

    if (data === "support") {
      await ctx.answerCallbackQuery();
      return ctx.reply("☎️ Support এর জন্য অ্যাডমিনের সাথে যোগাযোগ করুন।");
    }

    await ctx.answerCallbackQuery();
  });

  // Create order
  bot.command("order", async (ctx) => {
    const args = ctx.message.text.split(" ");

    if (args.length !== 4) {
      return ctx.reply(
        "সঠিক নিয়ম:\n/order service_id profile_link quantity"
      );
    }

    const service = services.find(s => s.id === args[1]);

    if (!service) {
      return ctx.reply("ভুল Service ID। /start দিয়ে সার্ভিস দেখুন।");
    }

    const quantity = Number(args[3]);

    if (!Number.isInteger(quantity) || quantity <= 0) {
      return ctx.reply("সঠিক Quantity লিখুন।");
    }

    const id = nextOrderId++;

    const order = {
      id,
      userId: ctx.from.id,
      service: service.name,
      link: args[2],
      quantity,
      status: "Pending"
    };

    orders.set(id, order);

    await ctx.reply(
      `✅ Order request submitted!\n\n` +
      `Order ID: ${id}\n` +
      `Service: ${service.name}\n` +
      `Quantity: ${quantity}\n` +
      `Status: Pending`
    );

    await ctx.api.sendMessage(
      ADMIN_ID,
      `📦 New Order #${id}\n\n` +
      `User ID: ${ctx.from.id}\n` +
      `Service: ${service.name}\n` +
      `Link: ${args[2]}\n` +
      `Quantity: ${quantity}`
    );
  });

  // Payment request
  bot.command("payment", async (ctx) => {
    const args = ctx.message.text.split(" ");

    if (args.length !== 4) {
      return ctx.reply(
        "সঠিক নিয়ম:\n/payment bKash 500 TRANSACTION_ID"
      );
    }

    const amount = Number(args[2]);

    if (!Number.isFinite(amount) || amount <= 0) {
      return ctx.reply("সঠিক টাকার পরিমাণ লিখুন।");
    }

    const id = nextPaymentId++;

    payments.set(id, {
      id,
      userId: ctx.from.id,
      method: args[1],
      amount,
      trx: args[3],
      status: "Pending"
    });

    await ctx.reply(
      `✅ Payment request submitted!\n` +
      `Payment ID: ${id}\n` +
      `Amount: ${amount} BDT\n` +
      `Status: Pending`
    );

    await ctx.api.sendMessage(
      ADMIN_ID,
      `💰 New Payment #${id}\n\n` +
      `User ID: ${ctx.from.id}\n` +
      `Method: ${args[1]}\n` +
      `Amount: ${amount} BDT\n` +
      `Transaction ID: ${args[3]}\n\n` +
      `Approve: /approve ${id}\n` +
      `Reject: /reject ${id}`
    );
  });

  // Admin panel
  bot.command("admin", async (ctx) => {
    if (!isAdmin(ctx)) {
      return ctx.reply("❌ Access denied.");
    }

    await ctx.reply(
      "👑 Admin Panel\n\n" +
      `/payments - Payment list\n` +
      `/allorders - Order list\n` +
      `/approve ID - Approve payment\n` +
      `/reject ID - Reject payment`
    );
  });

  // Pending payments
  bot.command("payments", async (ctx) => {
    if (!isAdmin(ctx)) return ctx.reply("Access denied.");

    const list = [...payments.values()]
      .filter(p => p.status === "Pending");

    if (!list.length) return ctx.reply("No pending payments.");

    for (const p of list) {
      await ctx.reply(
        `Payment #${p.id}\nUser: ${p.userId}\n` +
        `Amount: ${p.amount} BDT\nMethod: ${p.method}\n` +
        `TRX: ${p.trx}`
      );
    }
  });

  // All orders
  bot.command("allorders", async (ctx) => {
    if (!isAdmin(ctx)) return ctx.reply("Access denied.");

    if (orders.size === 0) return ctx.reply("No orders.");

    for (const o of orders.values()) {
      await ctx.reply(
        `Order #${o.id}\nUser: ${o.userId}\n` +
        `Service: ${o.service}\nQuantity: ${o.quantity}\n` +
        `Status: ${o.status}`
      );
    }
  });

  // Approve payment
  bot.command("approve", async (ctx) => {
    if (!isAdmin(ctx)) return ctx.reply("Access denied.");

    const id = Number(ctx.message.text.split(" ")[1]);
    const payment = payments.get(id);

    if (!payment || payment.status !== "Pending") {
      return ctx.reply("Payment not found or already processed.");
    }

    payment.status = "Approved";

    balances.set(
      payment.userId,
      getBalance(payment.userId) + payment.amount
    );

    await ctx.reply(`✅ Payment #${id} approved.`);

    await ctx.api.sendMessage(
      payment.userId,
      `✅ Your payment has been approved!\n` +
      `Added balance: ${payment.amount} BDT\n` +
      `Current balance: ${getBalance(payment.userId)} BDT`
    );
  });

  // Reject payment
  bot.command("reject", async (ctx) => {
    if (!isAdmin(ctx)) return ctx.reply("Access denied.");

    const id = Number(ctx.message.text.split(" ")[1]);
    const payment = payments.get(id);

    if (!payment || payment.status !== "Pending") {
      return ctx.reply("Payment not found or already processed.");
    }

    payment.status = "Rejected";

    await ctx.reply(`❌ Payment #${id} rejected.`);

    await ctx.api.sendMessage(
      payment.userId,
      `❌ Your payment request #${id} was rejected.`
    );
  });

}

module.exports = { registerCommands };
