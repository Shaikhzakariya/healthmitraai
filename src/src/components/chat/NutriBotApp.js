import React, { useState, useRef, useEffect, useContext } from 'react';
import {
    doc,
    setDoc,
    getDoc,
    collection,
    addDoc,
    onSnapshot,
    query,
    orderBy,
    serverTimestamp,
    deleteDoc,
    getDocs,
    updateDoc,
    increment
} from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import ChatPage from './ChatPage';
import ProfileModal from '../common/ProfileModal';
import ConfirmationModal from '../common/ConfirmationModal';
import HomePage from '../pages/HomePage';
import FeaturesPage from '../pages/FeaturesPage';
import { retryWithExponentialBackoff } from '../../utils/apiUtils';
import { allSuggestions, isSpeechRecognitionSupported, SpeechRecognition } from '../../constants/suggestions';
import { Home, Zap, ChefHat, Plus, Trash2, MessageSquare, Loader2, PlusCircle, Search, Image as ImageIcon, CheckCircle } from 'lucide-react';

// --- (Toast Notification Component) ---
const Toast = ({ message, onClose }) => {
    useEffect(() => {
        const timer = setTimeout(onClose, 3000);
        return () => clearTimeout(timer);
    }, [onClose]);

    return (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-[60] bg-green-600 text-white px-6 py-3 rounded-full shadow-2xl flex items-center animate-fade-in-down">
            <CheckCircle className="w-5 h-5 mr-2" />
            <span className="text-sm font-medium">{message}</span>
        </div>
    );
};

// --- (ChatHistory Component) ---
const ChatHistory = ({
    history,
    activeChatId,
    onNewChat,
    onSelectChat,
    onDeleteRequest,
    isLoading,
    searchQuery,
    setSearchQuery,
    totalImages,
    imageLimit
}) => {
    const filteredHistory = history.filter(chat =>
        (chat.title || 'Untitled Chat').toLowerCase().includes(searchQuery.toLowerCase())
    );

    // Calculate percentage for progress bar
    const usagePercentage = Math.min((totalImages / imageLimit) * 100, 100);
    const isLimitReached = totalImages >= imageLimit;

    return (
        <div className="fixed top-0 left-0 h-full w-64 bg-gray-900 bg-opacity-95 p-4 border-r border-purple-700/50 flex flex-col transform transition-transform duration-300 ease-in-out z-50 md:static md:w-1/4 md:translate-x-0 md:shadow-none backdrop-blur-md">

            {/* New Chat Button */}
            <button
                onClick={onNewChat}
                className="flex items-center justify-center w-full p-3 mb-4 text-white bg-gradient-to-r from-purple-600 to-indigo-600 rounded-xl hover:from-purple-700 hover:to-indigo-700 transition-all shadow-lg text-sm font-medium transform hover:scale-[1.02]"
            >
                <PlusCircle className="w-4 h-4 mr-2" /> New Chat
            </button>

            {/* Image Usage Stats Box */}
            <div className="bg-gray-800/50 rounded-lg p-3 mb-4 border border-gray-700">
                <div className="flex justify-between items-center mb-1">
                    <span className="text-xs text-gray-400 font-medium">Image Storage</span>
                    <span className={`text-xs font-bold ${isLimitReached ? 'text-red-400' : 'text-purple-300'}`}>
                        {totalImages} / {imageLimit}
                    </span>
                </div>
                <div className="w-full bg-gray-700 rounded-full h-1.5 overflow-hidden">
                    <div
                        className={`h-1.5 rounded-full transition-all duration-500 ${isLimitReached ? 'bg-red-500' : 'bg-purple-500'}`}
                        style={{ width: `${usagePercentage}%` }}
                    ></div>
                </div>
                {isLimitReached && (
                    <p className="text-[10px] text-red-400 mt-1 italic">Limit reached. Delete chats to free space.</p>
                )}
            </div>

            {/* Search Bar */}
            <div className="mb-2 relative">
                <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search chats..."
                    className="w-full p-2 pl-3 text-xs text-white bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600 pr-8 transition-colors"
                />
                <Search className="absolute right-2 top-2.5 w-3.5 h-3.5 text-gray-500" />
            </div>

            <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 mt-2 px-1">Recent Chats</h2>

            {/* Chat List */}
            <div className="flex-grow overflow-y-auto custom-scrollbar pr-1 -mr-2">
                {isLoading && (
                    <div className="flex justify-center items-center h-20">
                        <Loader2 className="animate-spin text-purple-400 w-5 h-5" />
                    </div>
                )}
                {!isLoading && filteredHistory.length === 0 && (
                    <div className="text-center text-gray-500 mt-8 text-xs px-4">
                        <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        No chats found.
                    </div>
                )}
                <ul className="space-y-1">
                    {filteredHistory.map(chat => (
                        <li
                            key={chat.id}
                            onClick={() => onSelectChat(chat.id)}
                            className={`group flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-all border border-transparent ${activeChatId === chat.id
                                    ? 'bg-purple-900/40 border-purple-500/30'
                                    : 'hover:bg-gray-800 hover:border-gray-700'
                                }`}
                        >
                            <div className="flex flex-col flex-grow min-w-0 mr-2">
                                <span className={`truncate text-sm ${activeChatId === chat.id ? 'text-white font-medium' : 'text-gray-300'}`}>
                                    {chat.title || 'Untitled Chat'}
                                </span>
                                {/* Image Count Badge */}
                                <div className="flex items-center mt-1">
                                    <span className="text-[10px] text-gray-500">
                                        {chat.createdAt?.toDate().toLocaleDateString() || 'Just now'}
                                    </span>
                                    {chat.imageCount > 0 && (
                                        <span className="ml-auto flex items-center bg-gray-700 px-1.5 py-0.5 rounded text-[10px] text-yellow-400 border border-gray-600">
                                            <ImageIcon className="w-3 h-3 mr-1" />
                                            {chat.imageCount}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteRequest(chat.id);
                                }}
                                className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-red-400/10 rounded-md group-hover:opacity-100 transition-all"
                                title="Delete Chat"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
};

// --- (NUTRITION_FACTS array) ---
export const NUTRITION_FACTS = [
    { id: 1, fact: "Spinach (Palak) is a great source of iron, but it's 'non-heme' iron, which is best absorbed with Vitamin C. Squeeze lemon (nimbu) on your palak!" },
    { id: 2, fact: "The 'five-second rule' is a myth. Bacteria can contaminate food almost instantly, so it's best to wash or discard dropped items." },
    // ... facts
];

function NutriBotApp({ isAuthenticated, userId }) {
    const { db, updateUserTokens, hasExceededLimit, userPlan } = useContext(AppContext);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isPlaying, setIsPlaying] = useState(null);
    const [isListening, setIsListening] = useState(false);
    const [userProfile, setUserProfile] = useState(null);
    const [showProfileModal, setShowProfileModal] = useState(false);
    const [currentPage, setCurrentPage] = useState('home');
    const [fact, setFact] = useState(null);
    const [imageUpload, setImageUpload] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);
    const [activeChatFeature, setActiveChatFeature] = useState('chat');
    const [isSendingImage, setIsSendingImage] = useState(false);
    const [chatHistory, setChatHistory] = useState([]);
    const [activeChatId, setActiveChatId] = useState(null);
    const [isHistoryLoading, setIsHistoryLoading] = useState(true);
    const [isHistoryVisible, setIsHistoryVisible] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [toastMessage, setToastMessage] = useState(null); // State for Toast
    const messagesListenerUnsubscribe = useRef(null);
    const [modalConfig, setModalConfig] = useState({
        isOpen: false,
        title: '',
        message: '',
        onConfirm: () => { },
        confirmText: 'OK',
        showCancelButton: false,
    });
    const messagesEndRef = useRef(null);
    const audioRef = useRef(null);
    const speechRecognitionRef = useRef(null);

    // Helper to determine image limit based on plan
    const getImageLimit = () => {
        if (userPlan === 'Royal') return 30;
        if (userPlan === 'Premium') return 15;
        return 5; // Default limit for free users
    };

    // Calculate total images used
    const totalImagesUsed = chatHistory.reduce((sum, chat) => sum + (chat.imageCount || 0), 0);

    useEffect(() => {
        if (isSpeechRecognitionSupported) {
            speechRecognitionRef.current = new SpeechRecognition();
            speechRecognitionRef.current.continuous = false;
            speechRecognitionRef.current.interimResults = false;
            speechRecognitionRef.current.lang = 'en-US';

            speechRecognitionRef.current.onresult = (event) => {
                const transcript = event.results[0][0].transcript;
                setInput(transcript);
                handleSendMessage(transcript);
            };
            speechRecognitionRef.current.onend = () => setIsListening(false);
            speechRecognitionRef.current.onerror = (event) => {
                console.error('Speech recognition error:', event.error);
                setIsListening(false);
            };
        }
    }, []);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.onended = () => setIsPlaying(null);
        }
    }, [isPlaying]);

    useEffect(() => {
        if (!db || !userId || !isAuthenticated) return;
        const fetchProfile = async () => {
            const docRef = doc(db, `users/${userId}/profile/info`);
            try {
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) setUserProfile(docSnap.data());
                else setUserProfile(null);
            } catch (error) {
                console.error("Error fetching user profile:", error);
                setUserProfile(null);
            }
        };
        fetchProfile();
    }, [db, userId, isAuthenticated]);

    useEffect(() => {
        if (!db || !userId) return;
        setIsHistoryLoading(true);
        const chatsCollectionRef = collection(db, `users/${userId}/chats`);
        const q = query(chatsCollectionRef, orderBy('createdAt', 'desc'));

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const history = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setChatHistory(history);
            setIsHistoryLoading(false);
        }, (error) => {
            console.error("Error fetching chat history:", error);
            setIsHistoryLoading(false);
        });
        return () => unsubscribe();
    }, [db, userId]);

    useEffect(() => {
        if (messagesListenerUnsubscribe.current) messagesListenerUnsubscribe.current();

        if (db && userId && activeChatId) {
            const messagesCollectionRef = collection(db, `users/${userId}/chats/${activeChatId}/messages`);
            const q = query(messagesCollectionRef, orderBy('timestamp', 'asc'));

            messagesListenerUnsubscribe.current = onSnapshot(q, (snapshot) => {
                const fetchedMessages = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setMessages(fetchedMessages);
            }, (error) => console.error("Error fetching messages for chat:", error));
        }
        return () => {
            if (messagesListenerUnsubscribe.current) messagesListenerUnsubscribe.current();
        };
    }, [db, userId, activeChatId]);

    const saveUserProfile = async (profile) => {
        if (!db || !userId || !isAuthenticated) return;
        const docRef = doc(db, `users/${userId}/profile/info`);
        try {
            await setDoc(docRef, profile, { merge: true });
            setUserProfile(profile);
            setShowProfileModal(false);
        } catch (error) {
            console.error("Error saving user profile:", error);
        }
    };

    const handleDeleteProfile = () => {
        setModalConfig({
            isOpen: true,
            title: 'Delete Profile Data',
            message: 'Are you sure you want to delete your profile? You will stop receiving personalized recommendations.',
            onConfirm: async () => {
                if (!db || !userId) return;
                try {
                    await deleteDoc(doc(db, `users/${userId}/profile/info`));
                    setUserProfile(null);
                    setShowProfileModal(false);
                    setModalConfig(prev => ({ ...prev, isOpen: false }));
                } catch (error) {
                    console.error("Error deleting profile:", error);
                }
            },
            confirmText: 'Delete Profile',
            showCancelButton: true,
        });
    };

    const handleImageUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                const base64Data = reader.result.split(',')[1];
                setImageUpload(base64Data);
                setImagePreview(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const clearImageUpload = () => {
        setImageUpload(null);
        setImagePreview(null);
        setInput('');
    };

    const handleNewChat = () => {
        setActiveChatId(null);
        setMessages([]);
        if (messagesListenerUnsubscribe.current) {
            messagesListenerUnsubscribe.current();
            messagesListenerUnsubscribe.current = null;
        }
        setCurrentPage('chat');
        setIsHistoryVisible(false);
    };

    const handleSelectChat = (chatId) => {
        setActiveChatId(chatId);
        setCurrentPage('chat');
        setIsHistoryVisible(false);
    };

    const deleteChatLogic = async (chatId) => {
        if (!db || !userId || !chatId) return;

        try {
            // Find the chat being deleted to get its image count for the toast message
            const chatToDelete = chatHistory.find(c => c.id === chatId);
            const freedImages = chatToDelete?.imageCount || 0;

            const messagesCollectionRef = collection(db, `users/${userId}/chats/${chatId}/messages`);
            const messagesSnapshot = await getDocs(messagesCollectionRef);
            const deletePromises = messagesSnapshot.docs.map(doc => deleteDoc(doc.ref));
            await Promise.all(deletePromises);

            const chatDocRef = doc(db, `users/${userId}/chats/${chatId}`);
            await deleteDoc(chatDocRef);

            // Logic to calculate how many images user can attach now
            const currentTotal = totalImagesUsed; // This is the total BEFORE deletion updates in state
            const limit = getImageLimit();
            // The new total will be (currentTotal - freedImages)
            // But for the user message, we just want to say "X slots freed".

            if (freedImages > 0) {
                setToastMessage(`Chat deleted. ${freedImages} image slot${freedImages > 1 ? 's' : ''} freed!`);
            } else {
                setToastMessage("Chat deleted successfully.");
            }

            if (activeChatId === chatId) {
                handleNewChat();
            }
        } catch (error) {
            console.error("Error deleting chat:", error);
        }
    };

    const handleDeleteChatRequest = (chatId) => {
        setModalConfig({
            isOpen: true,
            title: 'Delete Chat',
            message: 'Are you sure you want to permanently delete this chat?',
            onConfirm: () => handleDeleteConfirm(chatId),
            confirmText: 'Delete',
            showCancelButton: true,
        });
    };

    const handleDeleteConfirm = (chatId) => {
        if (chatId) deleteChatLogic(chatId);
        setModalConfig({ ...modalConfig, isOpen: false });
    };

    const getBotResponse = async (chatHistory, imageData) => {
        const apiChatHistory = chatHistory.map(msg => ({
            role: msg.sender === 'user' ? 'user' : 'model',
            parts: [{ text: msg.text }]
        }));

        const systemPromptBase = `Your name is HealthAi. You are an AI-powered nutrition and health assistant...`; // (Shortened for brevity)
        // ... (Keep existing prompt logic) ...
        // Re-injecting simple prompt logic for context:
        if (userProfile && userProfile.name) {
            const profileContext = `The user's name is ${userProfile.name}...`;
            apiChatHistory.unshift({ role: "user", parts: [{ text: systemPromptBase + profileContext }] });
        } else {
            apiChatHistory.unshift({ role: "user", parts: [{ text: systemPromptBase }] });
        }

        let payload;
        if (imageData) {
            payload = {
                contents: [{
                    role: "user",
                    parts: [{ text: input?.trim() }, { inlineData: { mimeType: "image/png", data: imageData } }]
                }],
            };
        } else {
            payload = { contents: apiChatHistory };
        }

        try {
            const response = await retryWithExponentialBackoff(async () => {
                const res = await fetch("/.netlify/functions/generateContent", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                });
                if (!res.ok) throw new Error("API Error");
                return res.json();
            });

            if (response.candidates?.[0]?.content?.parts?.[0]?.text) {
                return response.candidates[0].content.parts[0].text;
            }
            return "I'm sorry, I couldn't get a clear response.";
        } catch (error) {
            console.error("API Error", error);
            return "Oops! Something went wrong.";
        }
    };

    const fetchNutrientFacts = async () => {
        try {
            await new Promise(resolve => setTimeout(resolve, 750));
            setFact(NUTRITION_FACTS[Math.floor(Math.random() * NUTRITION_FACTS.length)]);
        } catch (e) { console.error(e); }
    };

    const handleTextToSpeech = async (text, index) => { /* Keep original */ };

    const handleSendMessage = async (message = input) => {
        if ((message.trim() === '' && !imageUpload) || !isAuthenticated || !db || !userId) return;

        if (hasExceededLimit) {
            setModalConfig({
                isOpen: true,
                title: 'Credit Limit Exceeded',
                message: 'Monthly limit exceeded.',
                onConfirm: () => setModalConfig({ ...modalConfig, isOpen: false }),
                confirmText: 'OK',
            });
            return;
        }

        // --- IMAGE LIMIT LOGIC ---
        if (imageUpload) {
            const limit = getImageLimit();
            if (totalImagesUsed >= limit) {
                setModalConfig({
                    isOpen: true,
                    title: 'Image Storage Full',
                    message: `You have used ${totalImagesUsed}/${limit} image slots. Please delete old chats containing images to free up space.`,
                    onConfirm: () => setModalConfig({ ...modalConfig, isOpen: false }),
                    confirmText: 'Understood',
                    showCancelButton: false,
                });
                return;
            }
        }

        if (activeChatId) {
            const userMessageCount = messages.filter(msg => msg.sender === 'user').length;
            if (userMessageCount >= 10) {
                setModalConfig({
                    isOpen: true,
                    title: 'Message Limit Reached',
                    message: '10-message limit reached for this chat. Start a new one.',
                    onConfirm: () => setModalConfig({ ...modalConfig, isOpen: false }),
                    confirmText: 'OK',
                });
                return;
            }
        }

        if (audioRef.current) {
            audioRef.current.pause();
            setIsPlaying(null);
        }

        setFact(null);
        const newUserMessage = { sender: 'user', text: message.trim(), image: imagePreview, timestamp: serverTimestamp() };
        const tempMessages = [...messages, { ...newUserMessage, timestamp: new Date().toISOString() }];
        setMessages(tempMessages);

        const currentImageUpload = imageUpload;
        setInput('');
        clearImageUpload();
        setIsLoading(true);
        setIsSendingImage(!!currentImageUpload);
        fetchNutrientFacts();

        let currentChatId = activeChatId;

        try {
            if (!currentChatId) {
                const newChatRef = await addDoc(collection(db, `users/${userId}/chats`), {
                    title: message.trim().substring(0, 40),
                    createdAt: serverTimestamp(),
                    imageCount: currentImageUpload ? 1 : 0
                });
                currentChatId = newChatRef.id;
                setActiveChatId(currentChatId);
            } else {
                if (currentImageUpload) {
                    await updateDoc(doc(db, `users/${userId}/chats/${currentChatId}`), {
                        imageCount: increment(1)
                    });
                }
            }

            const messagesRef = collection(db, `users/${userId}/chats/${currentChatId}/messages`);
            await addDoc(messagesRef, newUserMessage);
            const botResponseText = await getBotResponse(tempMessages, currentImageUpload);
            await addDoc(messagesRef, { sender: 'bot', text: botResponseText, timestamp: serverTimestamp() });

        } catch (error) {
            console.error("Error sending message:", error);
            setMessages(prev => [...prev, { sender: 'bot', text: "Error saving message." }]);
        } finally {
            setIsLoading(false);
            setIsSendingImage(false);
        }
    };

    const toggleSpeechRecognition = () => { /* Keep original */ };
    const handleKeyPress = (e) => { if (e.key === 'Enter' && !isLoading) handleSendMessage(); };

    const renderPage = () => {
        if (!isAuthenticated) return <div className="text-white text-center mt-10">Please log in.</div>;

        switch (currentPage) {
            case 'home': return <HomePage onNavigate={setCurrentPage} />;
            case 'chat': return <ChatPage
                messages={messages}
                input={input}
                setInput={setInput}
                isLoading={isLoading}
                isSendingImage={isSendingImage}
                isListening={isListening}
                handleSendMessage={handleSendMessage}
                toggleSpeechRecognition={toggleSpeechRecognition}
                handleTextToSpeech={handleTextToSpeech}
                isPlaying={isPlaying}
                messagesEndRef={messagesEndRef}
                suggestions={allSuggestions}
                handleKeyPress={handleKeyPress}
                fact={fact}
                handleImageUpload={handleImageUpload}
                imagePreview={imagePreview}
                clearImageUpload={clearImageUpload}
                onFeatureSelect={setActiveChatFeature}
                activeFeature={activeChatFeature}
            />;
            case 'features': return <FeaturesPage onGoBack={() => setCurrentPage('home')} />;
            default: return <HomePage onNavigate={setCurrentPage} />;
        }
    };

    return (
        <div className="bg-gradient-to-br from-gray-900 via-purple-900 to-indigo-900 flex justify-center p-1 md:p-1 font-inter text-white">
            <div className="relative w-full max-w-6xl h-[90vh] md:h-[92vh] bg-gray-800 bg-opacity-70 backdrop-filter backdrop-blur-lg shadow-2xl overflow-hidden border border-purple-700/50 flex flex-col md:flex-row">

                {/* Toast Notification */}
                {toastMessage && (
                    <Toast message={toastMessage} onClose={() => setToastMessage(null)} />
                )}

                {showProfileModal && (
                    <ProfileModal
                        onSubmit={saveUserProfile}
                        onClose={() => setShowProfileModal(false)}
                        userProfile={userProfile}
                        onDelete={userProfile ? handleDeleteProfile : null}
                    />
                )}

                <ConfirmationModal
                    isOpen={modalConfig.isOpen}
                    onClose={() => setModalConfig({ ...modalConfig, isOpen: false })}
                    onConfirm={modalConfig.onConfirm}
                    title={modalConfig.title}
                    message={modalConfig.message}
                    confirmText={modalConfig.confirmText}
                    showCancelButton={modalConfig.showCancelButton}
                />

                <div className="absolute inset-0 pointer-events-none border-4 border-transparent animate-pulse-slow"
                    style={{
                        backgroundImage: 'linear-gradient(to right, #8B5CF6, #EC4899, #10B981)',
                        WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                        WebkitMaskComposite: 'xor',
                        maskComposite: 'exclude'
                    }}></div>

                {isAuthenticated && isHistoryVisible && (
                    <ChatHistory
                        history={chatHistory}
                        activeChatId={activeChatId}
                        onNewChat={handleNewChat}
                        onSelectChat={handleSelectChat}
                        onDeleteRequest={handleDeleteChatRequest}
                        isLoading={isHistoryLoading}
                        searchQuery={searchQuery}
                        setSearchQuery={setSearchQuery}
                        totalImages={totalImagesUsed}
                        imageLimit={getImageLimit()}
                    />
                )}

                {isHistoryVisible && (
                    <div
                        className="fixed inset-0 bg-black bg-opacity-50 z-40 md:hidden"
                        onClick={() => setIsHistoryVisible(false)}
                    />
                )}

                <div className="flex-grow flex flex-col overflow-y-auto scrollbar-thin scrollbar-thumb-purple-700 scrollbar-track-gray-800">
                    <div className="p-2 md:p-1 border-b border-purple-700/50 flex items-center justify-center">
                        <div className="flex flex-wrap items-center space-x-2 md:space-x-4">
                            {userId && (
                                <span className="hidden md:inline text-purple-300 text-xs px-2 py-1 bg-gray-700 rounded-full">
                                    ID: {userId}
                                </span>
                            )}
                            <button onClick={() => setCurrentPage('home')} className="float-left text-white p-1 md:p-2 rounded-full bg-gray-700 hover:bg-gray-600 transition-colors" title="Home">
                                <Home className="w-4 h-4 md:w-5 h-5 text-gray-300" />
                            </button>
                            <button onClick={() => setCurrentPage('features')} className="text-white p-1 md:p-2 rounded-full bg-gray-700 hover:bg-gray-600 transition-colors" title="View Features">
                                <Zap className="w-4 h-4 md:w-5 h-5 text-yellow-300" />
                            </button>
                            {isAuthenticated && (
                                <button onClick={() => setShowProfileModal(true)} className="group flex items-center text-purple-300 text-xs md:text-sm p-1 md:p-2 px-2 md:px-3 rounded-full bg-gray-700 hover:bg-gray-600 transition-colors">
                                    <ChefHat className="w-4 h-4 md:w-5 h-5 mr-1 text-purple-400 group-hover:animate-spin-slow" />
                                    {userProfile && userProfile.name ? `Hi, ${userProfile.name}` : "Set Profile"}
                                </button>
                            )}
                            {isAuthenticated && (
                                <button onClick={() => setIsHistoryVisible(true)} className="text-white p-1 md:p-2 rounded-full bg-gray-700 hover:bg-gray-600 transition-colors" title="View Chat History">
                                    <Search className="w-4 h-4 md:w-5 h-5" />
                                </button>

                            )}
                            {isAuthenticated && (
                                <button
                                    onClick={() => setIsHistoryVisible(true)}
                                   className="text-white p-1 md:p-2 rounded-full bg-gray-700 hover:bg-gray-600 transition-colors">
                                    <Plus className="w-4 h-4 md:w-5 h-5" />
                                
                                </button>


                            )}
                            <span>Add or Search</span>
                        </div>
                    </div>

                    <div className="flex-grow min-h-0 p-2 md:p-4">
                        {renderPage()}
                    </div>
                </div>
                <audio ref={audioRef} className="hidden"></audio>
            </div>
        </div>
    );
}

export default NutriBotApp;