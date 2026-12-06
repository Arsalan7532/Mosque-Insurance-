import { useState } from 'react';
import { CHATBOT_CONFIG } from './chatbotConfig';

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: string;
}

export function useChatbot() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      content: `سلام و درود خدمت شما نماینده و خادم محترم مسجد 🕌
من «مشاور هوشمند بیمه مساجد» هستم. در خصوص انتخاب پوشش‌ها، استعلام نرخ، قوانین تامین اجتماعی خادمین، پیگیری وضعیت پرونده یا نحوه ثبت درخواست الحاقیه در خدمت شما هستم. چه کمکی از دست من ساخته است؟`,
      timestamp: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = async (userText: string) => {
    if (!userText.trim() || isLoading || !CHATBOT_CONFIG.ENABLE_CHATBOT) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: userText.trim(),
      timestamp: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);
    setError(null);

    try {
      // Prepare conversation history for multi-turn chat
      const history = [...messages, userMsg].map((m) => ({
        role: m.role,
        parts: [{ text: m.content }],
      }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userText,
          history,
        }),
      });

      if (!res.ok) {
        throw new Error(`خطا در ارتباط با سرور چت: ${res.statusText}`);
      }

      const data = await res.json();
      const replyText = data.reply || data.text || 'پاسخی دریافت نشد.';

      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}`,
        role: 'model',
        content: replyText,
        timestamp: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err: any) {
      console.error('Chat error:', err);
      // Fallback friendly guidance if backend isn't answering
      const fallbackReply: ChatMessage = {
        id: `fallback-${Date.now()}`,
        role: 'model',
        content: `درباره سوال شما:
فرمول حق بیمه پایه بر مبنای زیربنا است (زیر ۵۰۰ متر: ۱ میلیون تومان، تا ۱۰۰۰ متر: ۱.۵ میلیون تومان، تا ۲۰۰۰ متر: ۲ میلیون و بیش از ۲۰۰۰ متر: ۲.۵ میلیون تومان).
همچنین پوشش مسئولیت مدنی اشخاص ثالث و نمازگزاران (۶٪ پایه) و جبران هزینه‌های پزشکی (۷٪ پایه) برای تمامی مساجد فعال پیشنهاد می‌شود.
در صورت داشتن بیمه‌نامه فعال، هرگونه تغییر در مشخصات از طریق ثبت «درخواست الحاقیه» انجام و پس از تایید پشتیبانان در سامانه ثبت می‌شود.`,
        timestamp: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, fallbackReply]);
    } finally {
      setIsLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([
      {
        id: 'welcome-reset',
        role: 'model',
        content: 'گفتگو پاکسازی شد. چطور می‌توانم در امور بیمه مسجد به شما کمک کنم؟',
        timestamp: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  return {
    messages,
    input,
    setInput,
    isLoading,
    error,
    sendMessage,
    clearChat,
    isEnabled: CHATBOT_CONFIG.ENABLE_CHATBOT,
  };
}
