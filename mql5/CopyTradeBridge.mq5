//+------------------------------------------------------------------+
//| CopyTradeBridge.mq5 — own MT5 relay scaffold, NOT MetaAPI       |
//| Demo/simulation default. ENABLE_LIVE_TRADING=false by default.   |
//| MQL5 not compiled/live-tested in this repo.                       |
//+------------------------------------------------------------------+
#property strict

input string WebServerUrl = "http://localhost:8791";
input string WebSecret = "";                 // MT5_WEBHOOK_SECRET
input string TraderId = "tm";
input string UserId = "copy-user";
input bool EnableLiveTrading = false;         // real OrderSend/PositionModify only if true
input bool DryRun = true;                     // no orders if true
input bool RequireManualConfirm = true;       // manual mode is safe default
input int TimerSeconds = 1;
input double MaxLot = 0.1;
input double MinLot = 0.01;
input double LotStep = 0.01;
input double MaxRiskPercent = 1.0;
input int MaxSlippage = 10;
input int MaxSpread = 50;
input bool CopySlTp = true;

string SecretHeader()
{
   return "Content-Type: application/json\r\nX-MT5-Secret: " + WebSecret;
}

string JsonEscape(string value)
{
   StringReplace(value, "\\", "\\\\");
   StringReplace(value, "\"", "\\\"");
   StringReplace(value, "\r", " ");
   StringReplace(value, "\n", " ");
   return value;
}

bool SendEvent(string type, ulong positionId, ulong orderTicket, ulong dealTicket, string symbol, long side, double volume, double price)
{
   double sl = 0, tp = 0, current = 0, openPrice = price, profit = 0;
   string sym = symbol;
   if(PositionSelectByTicket(positionId))
     {
      sl = PositionGetDouble(POSITION_SL);
      tp = PositionGetDouble(POSITION_TP);
      current = SymbolInfoDouble(sym, SYMBOL_BID);
      openPrice = PositionGetDouble(POSITION_PRICE_OPEN);
      profit = PositionGetDouble(POSITION_PROFIT);
     }
   double spread = SymbolInfoInteger(sym, SYMBOL_SPREAD);
   string json = StringFormat(
      "{\"eventId\":\"%s:%s:%s:%I64u:%s\",\"traderId\":\"%s\",\"userId\":\"%s\",\"type\":\"%s\",\"tradeId\":\"%I64u\",\"positionId\":\"%I64u\",\"orderTicket\":\"%I64u\",\"dealTicket\":\"%I64u\",\"symbol\":\"%s\",\"side\":\"%s\",\"lot\":%.8f,\"openPrice\":%.8f,\"currentPrice\":%.8f,\"price\":%.8f,\"sl\":%.8f,\"tp\":%.8f,\"expectedPrice\":%.8f,\"modifiedTime\":\"%s\",\"openTime\":\"%s\",\"spread\":%.8f,\"profit\":%.8f,\"source\":\"mql5\"}",
      JsonEscape(TraderId), type, symbol, GetTickCount64(), TimeToString(TimeCurrent(), TIME_DATE|TIME_SECONDS),
      JsonEscape(TraderId), JsonEscape(UserId), type, positionId, positionId, orderTicket, dealTicket,
      JsonEscape(symbol), side == ORDER_TYPE_BUY ? "buy" : "sell", volume, openPrice, current, price, sl, tp,
      tp > 0 ? tp : sl, TimeToString(TimeCurrent(), TIME_DATE|TIME_SECONDS), TimeToString(TimeCurrent(), TIME_DATE|TIME_SECONDS), spread, profit);
   char data[]; StringToCharArray(json, data, 0, WHOLE_ARRAY);
   char result[]; string resultHeaders;
   ResetLastError();
   int rc = WebRequest("POST", WebServerUrl + "/api/mt5/events", SecretHeader(), 3000, data, result, resultHeaders);
   if(rc == -1) Print("WebRequest error: ", GetLastError());
   return rc != -1;
}

void OnTradeTransaction(const MqlTradeTransaction &trans, const MqlTradeRequest &request, const MqlTradeResult &result)
{
   string type = "";
   if(trans.type == TRADE_TRANSACTION_ORDER_ADD || trans.type == TRADE_TRANSACTION_DEAL_ADD) type = "opened";
   else if(trans.type == TRADE_TRANSACTION_ORDER_UPDATE || trans.type == TRADE_TRANSACTION_POSITION) type = "modified";
   else if(trans.type == TRADE_TRANSACTION_ORDER_DELETE || trans.type == TRADE_TRANSACTION_DEAL_DELETE) type = "closed";
   if(type == "") return;
   SendEvent(type, trans.position, request.order, trans.deal, request.symbol, request.type, request.volume, request.price);
}

int OnInit()
{
   EventSetTimer(TimerSeconds);
   return(INIT_SUCCEEDED);
}

void OnDeinit(const int reason) { EventKillTimer(); }

void OnTimer()
{
   // Receiver queue polling. Safe default: no live orders unless both flags are true.
   if(!EnableLiveTrading || DryRun || RequireManualConfirm) return;
   // TODO live order execution requires separate audited `OpenCopy` / `ModifyCopy` logic,
   // `OrderCalcProfit`, `SymbolInfo`, `order_check`, no-duplicate, reconcile, kill-switch, slippage/spread guards.
   // Current scaffold intentionally does not call OrderSend/PositionModify.
}
