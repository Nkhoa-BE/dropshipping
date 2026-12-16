import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { chatApi } from '../../api/chat';
import { chatErrorText, chatReducer, checkQuestion, initialChat, productIdFromPath } from '../../utils/chat';

const ChatContext = createContext(null);

/**
 * Trạng thái trợ lý AI của người bán (A.13), sống suốt phiên trong Layout người bán:
 * chuyển trang không gọi lại #63. Đổi tài khoản / đăng xuất (owner đổi) → làm rỗng mọi thứ (chatReducer 'owner').
 * Sản phẩm gắn kèm: id lấy từ đường dẫn /products/:id; tên do ProductDetailPage báo qua useChatProduct.
 */
export function ChatProvider({ children }) {
  const { user } = useAuth();
  const owner = user ? String(user.id ?? user.email ?? '') : null;
  const [state, dispatch] = useReducer(chatReducer, owner, initialChat);
  const [open, setOpen] = useState(false);
  const [pageProduct, setPageProduct] = useState(null);
  const ownerRef = useRef(owner);
  ownerRef.current = owner;

  useEffect(() => { dispatch({ type: 'owner', owner }); setOpen(false); setPageProduct(null); }, [owner]);

  const { pathname } = useLocation();
  const pathId = productIdFromPath(pathname);
  // Sang sản phẩm khác (hoặc quay lại) thì gắn lại theo trang mới; "Bỏ gắn" chỉ áp cho sản phẩm vừa bỏ
  useEffect(() => { dispatch({ type: 'reattach' }); }, [pathId]);
  const product = pathId && state.detached !== pathId
    ? { id: pathId, name: pageProduct && pageProduct.id === pathId ? pageProduct.name : null }
    : null;

  const load = useCallback(async () => {
    const o = ownerRef.current;
    dispatch({ type: 'loadStart' });
    try {
      const list = await chatApi.listMessages();
      dispatch({ type: 'loadOk', owner: o, messages: Array.isArray(list) ? list : [] });
    } catch (error) {
      dispatch({ type: 'loadFail', owner: o, error });
    }
  }, []);

  // Lần đầu mở khung trong phiên mới gọi #63
  useEffect(() => {
    if (open && owner && !state.loaded && !state.loading && !state.loadError) load();
  }, [open, owner, state.loaded, state.loading, state.loadError, load]);

  const productRef = useRef(product);
  productRef.current = product;
  const tempSeq = useRef(0);
  const sendingRef = useRef(false);
  sendingRef.current = state.sending;

  const send = useCallback(async (text) => {
    const q = checkQuestion(text);
    if (!q.ok || sendingRef.current) return;
    const o = ownerRef.current;
    const p = productRef.current;
    sendingRef.current = true; // chặn bấm 2 lần trước khi kịp vẽ lại
    tempSeq.current += 1;
    dispatch({ type: 'sendStart', text, tempId: `tmp-${tempSeq.current}` });
    try {
      const res = await chatApi.sendMessage({ message: q.value, productId: p?.id ?? null });
      dispatch({ type: 'sendOk', owner: o, userMessage: res?.userMessage, assistantMessage: res?.assistantMessage });
    } catch (err) {
      const { text: msg, dropProduct } = chatErrorText(err);
      if (dropProduct && p) dispatch({ type: 'detach', productId: p.id });
      dispatch({ type: 'sendFail', owner: o, text: msg });
    }
  }, []);

  const clear = useCallback(async () => {
    const o = ownerRef.current;
    await chatApi.clearMessages();
    dispatch({ type: 'cleared', owner: o });
  }, []);

  const value = useMemo(() => ({
    state, open, setOpen, product, load, send, clear, setPageProduct,
    setDraft: (text) => dispatch({ type: 'draft', text }),
    detach: () => { if (product) dispatch({ type: 'detach', productId: product.id }); },
  }), [state, open, product, load, send, clear]);

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
  return useContext(ChatContext);
}

/**
 * Trang chi tiết sản phẩm báo tên sản phẩm đang xem cho dòng "Đang hỏi về: …".
 * Ngoài ChatProvider (vd không có Layout người bán) thì không làm gì; rời trang thì bỏ tên, không để tên cũ còn lại.
 */
export function useChatProduct(id, name) {
  const set = useContext(ChatContext)?.setPageProduct;
  useEffect(() => {
    if (!set) return;
    set(id && name ? { id: Number(id), name } : null);
  }, [set, id, name]);
  useEffect(() => () => set?.(null), [set]);
}
