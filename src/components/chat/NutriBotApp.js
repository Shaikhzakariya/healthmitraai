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
    updateDoc,
    increment,
    getDocs
} from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import ChatPage from './ChatPage';
import ProfileModal from '../common/ProfileModal';
import ConfirmationModal from '../common/ConfirmationModal';
import HomePage from '../pages/HomePage';
import FeaturesPage from '../pages/FeaturesPage';
import { retryWithExponentialBackoff } from '../../utils/apiUtils';
import { pcmToWav, base64ToArrayBuffer } from '../../utils/audioUtils';
import { allSuggestions, isSpeechRecognitionSupported, SpeechRecognition } from '../../constants/suggestions';
import { Home, Zap, ChefHat, Plus, Trash2, MessageSquare, Loader2, Search } from 'lucide-react';

// --- (ChatHistory component remains the same, no changes) ---
const ChatHistory = ({ history, activeChatId, onNewChat, onSelectChat, onDeleteRequest, isLoading, onToggleHistory, searchQuery, setSearchQuery }) => {
    const filteredHistory = history.filter(chat =>
        (chat.title || 'Untitled Chat').toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="fixed top-0 left-0 h-full w-64 bg-gray-900 bg-opacity-90 p-4 border-r border-purple-700/50 flex flex-col transform transition-transform duration-300 ease-in-out z-50 md:static md:w-1/4 md:translate-x-0 md:shadow-none">
            <button
                onClick={onNewChat}
                className="flex items-center justify-center w-full p-2 mb-2 text-white bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors shadow-md text-sm"
            >
                <Plus className="w-4 h-4 mr-1" /> New Chat
            </button>
            <div className="mb-2">
                <div className="relative">
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search chats..."
                        className="w-full p-2 text-xs text-white bg-gray-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600 pr-8"
                    />
                    <Search className="absolute right-2 top-2 w-4 h-4 text-gray-400" />
                </div>
            </div>
            <h2 className="text-base font-semibold text-purple-300 mb-2 px-1">Chat History</h2>
            <div className="flex-grow overflow-y-auto custom-scrollbar pr-1">
                {isLoading && (
                    <div className="flex justify-center items-center h-full">
                        <Loader2 className="animate-spin text-purple-400 w-6 h-6" />
                    </div>
                )}
                {!isLoading && filteredHistory.length === 0 && (
                    <div className="text-center text-gray-500 mt-4 text-xs px-1">
                        <MessageSquare className="w-6 h-6 mx-auto mb-1" />
                        No matching chats. Start a new one!
                    </div>
                )}
                <ul>
                    {filteredHistory.map(chat => (
                        <li key={chat.id} className={`group flex items-center justify-between p-2 my-1 rounded-lg cursor-pointer transition-colors ${activeChatId === chat.id ? 'bg-purple-800' : 'hover:bg-gray-700'}`}>
                            <span onClick={() => onSelectChat(chat.id)} className="truncate flex-grow text-gray-300 text-xs">
                                {chat.title || 'Untitled Chat'}
                            </span>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteRequest(chat.id);
                                }}
                                className="ml-1 p-1 text-grey-800 text-grey-500 opacity-100 group-hover:opacity-50 transition-opacity"
                                title="Delete Chat"
                            >
                                <Trash2 className="w-3 h-3" />
                            </button>
                        </li>
                    ))}
                </ul>
            </div>

        </div>
    );
};


// --- (NUTRITION_FACTS array remains the same) ---
export const NUTRITION_FACTS = [
    { id: 1, fact: "Spinach (Palak) is a great source of iron, but it's 'non-heme' iron, which is best absorbed with Vitamin C. Squeeze lemon (nimbu) on your palak!" },
    { id: 2, fact: "The 'five-second rule' is a myth. Bacteria can contaminate food almost instantly, so it's best to wash or discard dropped items." },
    { id: 3, fact: "Cauliflower (Gobi) is a cruciferous vegetable, like broccoli and cabbage. It's rich in sulforaphane, a compound linked to health benefits." },
    { id: 4, fact: "Pomegranate (Anaar) seeds are high in antioxidants called punicalagins and punicic acid, which may help fight inflammation." },
    { id: 5, fact: "The 'heat' in chili peppers (mirch) comes from capsaicin, which is concentrated in the white pith (ribs), not just the seeds." },
    { id: 6, fact: "Lentils (dal) are a type of 'pulse,' which are the edible seeds of legume plants. They are an excellent source of fiber and plant-based protein." },
    { id: 7, fact: "Chickpeas (Chana) are a complete protein when combined with a whole grain like rice, providing all nine essential amino acids." },
    { id: 8, fact: "Soaking nuts and seeds before eating them can help reduce phytic acid, an 'anti-nutrient' that can inhibit mineral absorption." },
    { id: 9, fact: "Rock salt (Sendha Namak) is often used during fasting (vrat) as it's considered a purer, unprocessed form of salt." },
    { id: 10, fact: "Jowar (Sorghum) and Bajra (Pearl Millet) are gluten-free grains that are high in fiber and well-suited to India's dry climates." },
    { id: 11, fact: "The 'magic' of 'phulka' or 'roti' puffing up is steam. Water in the dough turns to steam, which inflates the two layers." },
    { id: 12, fact: "Ginger (Adrak) is a rhizome, not a root. It contains gingerol, which has powerful anti-inflammatory and antioxidant effects." },
    { id: 13, fact: "Cinnamon (Dalchini) is the inner bark of a tree. It's known for its potential to help regulate blood sugar levels." },
    { id: 14, fact: "Neem, a tree native to India, is famous for its bitter taste and antibacterial properties, which is why its twigs were used as toothbrushes." },
    { id: 15, fact: "Cloves (Laung) are dried flower buds. They are incredibly high in antioxidants, ranking as one of the most potent sources." },
    { id: 16, fact: "Coriander (Dhania) seeds are a spice, while its leaves (cilantro) are a herb. They come from the same plant but have different flavors." },
    { id: 17, fact: "Many 'dal-chawal' (lentil-rice) combinations form a complete protein, which is vital for vegetarian diets." },
    { id: 18, fact: "Cottage cheese (Paneer) is an 'acid-set' cheese, meaning it's made by curdling milk with a food acid like lemon juice or vinegar." },
    { id: 19, fact: "In Ayurveda, 'taste' (rasa) is a key part of nutrition. A balanced meal should ideally contain all six tastes: sweet, sour, salty, bitter, pungent, and astringent." },
    { id: 20, fact: "Honey is a natural humectant, meaning it attracts moisture. This is why it never spoils and keeps baked goods moist." },
    { id: 21, fact: "Cooking tomatoes (like in a curry) increases their lycopene content. Lycopene is an antioxidant that is more available to the body when cooked." },
    { id: 22, fact: "Rajma (kidney beans) must be boiled vigorously for at least 10 minutes to destroy phytohaemagglutinin, a natural toxin." },
    { id: 23, fact: "Potatoes are native to South America and were introduced to India by the Portuguese. They are now a staple food." },
    { id: 24, fact: "Makhana (Fox Nuts) are not actually nuts. They are the puffed seeds of a water lily, and are a low-calorie, protein-rich snack." },
    { id: 25, fact: "The 'cooling' effect of 'paan' (betel leaf) after a meal is due to its traditional use as a digestive aid and mouth freshener." },
    { id: 26, fact: "Poppy seeds (Khas Khas) are used to thicken gravies. They are also a source of calcium and healthy fats." },
    { id: 27, fact: "Samosas were not invented in India. They originated in the Middle East and were originally called 'sambosa'." },
    { id: 28, fact: "Coconut oil is high in medium-chain triglycerides (MCTs), a type of fat that is metabolized differently than other fats." },
    { id: 29, fact: "Alphonso, the 'King of Mangoes,' is named after a Portuguese general, Afonso de Albuquerque." },
    { id: 30, fact: "The water in a 'matka' (clay pot) stays cool through evaporation. Water seeps through the pot's pores and evaporates, cooling the water inside." },
    { id: 31, fact: "Black chickpeas (Kala Chana) are a great source of both soluble and insoluble fiber, aiding in digestion." },
    { id: 32, fact: "Holy Basil (Tulsi) is an adaptogen, which means it's a herb that is believed to help the body resist stressors." },
    { id: 33, fact: "Khichdi, a simple dish of rice and lentils, is often a person's first solid food as a baby and also a comfort food when sick." },
    { id: 34, fact: "Idlis are a perfect food: the combination of rice and urad dal, plus fermentation, makes them easy to digest and nutritious." },
    { id: 35, fact: "Sattu, a flour made from roasted grains (often barley or gram), is a popular 'poor man's protein' in North India." },
    { id: 36, fact: "The bright red color of Tandoori chicken traditionally came from 'ratan jot' (Alkanet root), not artificial food coloring." },
    { id: 37, fact: "The 'Biryani' originated in Persia and was brought to India by the Mughals, evolving into many regional variations." },
    { id: 38, fact: "Nutmeg (Jaiphal) is often used in small quantities as it contains myristicin, which can be toxic in large doses." },
    { id: 39, fact: "The world's hottest chili, the 'Bhut Jolokia' (Ghost Pepper), originates from Northeast India." },
    { id: 40, fact: "Eating with your hands is a traditional practice in India believed to enhance the sensory experience and connection with food." },
    { id: 41, fact: "Star Anise, the star-shaped spice, contains shikimic acid, which is a key ingredient in the antiviral medication Tamiflu." },
    { id: 42, fact: "Rasam is a traditional South Indian soup. Its watery base is rich in minerals and spices that are said to boost digestion." },
    { id: 43, fact: "The 'curry' in 'curry powder' is a British invention to imitate the flavor of Indian food. It's not a single spice used in India." },
    { id: 44, fact: "Fennel seeds (Saunf) are a common after-meal 'mukhwas' because they contain anethole, a compound that aids digestion." },
    { id: 45, fact: "Green bananas (raw bananas) are high in resistant starch, which functions like fiber and is good for gut health." },
    { id: 46, fact: "Basmati rice gets its unique aroma from a compound called 2-acetyl-1-pyrroline, which is also found in pandan leaves." },
    { id: 47, fact: "The 'lassi' from Punjab is a traditional probiotic drink that populates the gut with healthy bacteria." },
    { id: 48, fact: "Mustard oil's pungency comes from a compound called allyl isothiocyanate, which is also found in wasabi and horseradish." },
    { id: 49, fact: "In Ayurveda, 'eating for your dosha' (Vata, Pitta, Kapha) is a key concept of personalized nutrition." },
    { id: 50, fact: "Tamarind (Imli) pulp is a natural source of tartaric acid, a powerful antioxidant." },
    { id: 51, fact: "Sugarcane juice is a natural, unrefined sugar source that also contains electrolytes like potassium, making it a rehydrating drink." },
    { id: 52, fact: "The word 'chai' is the Hindi word for 'tea,' which came from the Chinese word 'cha'." },
    { id: 53, fact: "Cashews are native to Brazil and were introduced to India by the Portuguese in the 16th century, primarily to control coastal erosion." },
    { id: 54, fact: "The Banganapalli mango from Andhra Pradesh has a 'GI Tag' (Geographical Indication) to protect its origin and uniqueness." },
    { id: 55, fact: "Brinjal (Baingan) is technically a fruit, specifically a berry. It's a member of the nightshade family, like tomatoes and potatoes." },
    { id: 56, fact: "The 'dum' in 'Dum Pukht' or 'Dum Biryani' is a slow-cooking technique where the pot is sealed with dough." },
    { id: 57, fact: "The 'Udupi hotels' of Karnataka are famous for popularizing South Indian vegetarian food like idli, dosa, and vada across India." },
    { id: 58, fact: "The 'Panch Phoron' is a five-spice blend from Bengal (cumin, fennel, mustard, fenugreek, nigella) used for tempering." },
    { id: 59, fact: "Jalebi, a popular sweet, is made from a fermented batter of maida (refined flour) and yogurt." },
    { id: 60, fact: "The concept of 'tiffin' and the 'dabbawala' system in Mumbai is a world-famous, six-sigma-rated logistics network for home-cooked lunches." },
    { id: 61, fact: "Apples are not native to India. They were successfully cultivated on a commercial scale by Samuel Stokes (an American) in Himachal Pradesh." },
    { id: 62, fact: "Beetroot's vibrant color comes from betalains, antioxidants that are different from the anthocyanins found in red berries." },
    { id: 63, fact: "The 'Vindaloo' from Goa is a dish of Portuguese origin ('vinha d'alhos'), which originally meant pork marinated in wine and garlic." },
    { id: 64, fact: "Mung beans (Moong Dal) are one of the most cherished dals in Ayurveda because they are considered the easiest to digest." },
    { id: 65, fact: "Carom seeds (Ajwain) are often added to fried foods (like pakoras) as they are believed to aid digestion and prevent bloating." },
    { id: 66, fact: "The 'Pav' in 'Pav Bhaji' was introduced by the Portuguese, who brought their bread (pão) to Goa." },
    { id: 67, fact: "The 'Chicken Tikka Masala' was not invented in India. It was most likely created in Glasgow, Scotland, for the British palate." },
    { id: 68, fact: "A single 'murunga' (Moringa) pod, or drumstick, contains a significant portion of your daily Vitamin C requirement." },
    { id: 69, fact: "Papad (or Papadum) is a thin, crisp flatbread. Traditionally, it was sun-dried, which also acted as a natural preservative." },
    { id: 70, fact: "Raita, a yogurt-based side dish, is served with spicy food because the fat in the yogurt helps to dissolve the capsaicin." },
    { id: 71, fact: "The 'lassi' from Punjab is a traditional probiotic drink that populates the gut with healthy bacteria." },
    { id: 72, fact: "The 'Dahi Handi' festival, part of Janmashtami, involves breaking a pot of buttermilk (dahi)." },
    { id: 73, fact: "Saffron is the 'stigma' (part of the flower) of the Crocus sativus. It takes about 150,000 flowers to produce one kilogram." },
    { id: 74, fact: "Chutney is a method of preservation. The word comes from the Hindi 'chatni,' meaning 'to lick'." },
    { id: 75, fact: "The 'thali' system is a perfect example of balanced nutrition, ensuring you get carbs, proteins, fats, vitamins, and minerals in one meal." },
    { id: 76, fact: "The 'chaat' is a popular street food that hits multiple flavor profiles at once: sweet, sour, spicy, and crunchy." },
    { id: 77, fact: "The 'tava' (tawa) is a large, flat, disc-shaped griddle used for making rotis, dosas, and parathas." },
    { id: 78, fact: "The 'handi' is a traditional deep, narrow-mouthed cooking pot used for slow-cooking curries and biryanis." },
    { id: 79, fact: "The 'kadai' (karahi) is a wok-like, deep, circular pan used for frying and making gravies, like 'Kadai Paneer'." },
    { id: 80, fact: "A 'masala dabba' (spice box) is a staple in Indian kitchens, keeping the most-used spices readily accessible." },
    { id: 81, fact: "The 'tandoor' (clay oven) was popularized in India after the partition, brought by refugees from the Punjab region." },
    { id: 82, fact: "The 'chakla-belan' (rolling board and pin) is the traditional tool for making all Indian flatbreads." },
    { id: 83, fact: "The 'sil-batta' (grinding stone) is the traditional way to make chutneys and pastes, believed to give a better flavor than an electric mixer." },
    { id: 84, fact: "The 'pressure cooker' is an essential tool in most Indian homes, drastically cutting down the cooking time for dals and meats." },
    { id: 85, fact: "The 'idli steamer' is a specialized pot designed to perfectly steam multiple idlis at once." },
    { id: 86, fact: "The 'chimta' (tongs) is the key tool used to puff up a roti directly on an open flame." },
    { id: 87, fact: "The 'Parsi' community, originally from Persia, contributed dishes like 'Dhansak' (lentil and meat stew) to Indian cuisine." },
    { id: 88, fact: "The 'Chettinad' cuisine from Tamil Nadu is one of the spiciest and most aromatic in India, known for its complex spice blends." },
    { id: 89, fact: "The 'Wazwan' is a multi-course, traditional feast from Kashmir, which is a significant part of the region's culture." },
    { id: 90, fact: "The 'Bohri' community's 'Thaal' is a communal dining experience where a family eats from one large, shared platter." },
    { id: 91, fact: "The 'Naga' cuisine from Nagaland is known for its use of fermented bamboo shoots and the 'Bhut Jolokia' chili." },
    { id: 92, fact: "The 'Mughlai' cuisine is a rich, heavily spiced style of cooking from the Mughal Empire, giving us dishes like biryani and korma." },
    { id: 93, fact: "The 'Awadhi' cuisine from Lucknow is known for its 'dum' cooking and kebabs that are so soft they 'melt in your mouth'." },
    { id: 94, fact: "The 'Malvani' cuisine from the Konkan coast is famous for its use of coconut, 'kokum', and fresh seafood." },
    { id: 95, fact: "The 'Kathiawadi' cuisine from Gujarat is known for its sweet, spicy, and sour flavors, often served in a thali." },
    { id: 96, fact: "The 'Hyderabadi' cuisine is a blend of Mughlai and Telugu influences, famous for its rich 'Hyderabadi Biryani'." },
    { id: 97, fact: "The 'Rajasthani' cuisine was shaped by its arid climate, leading to dishes like 'Dal Baati Churma' that use less water and last long." },
    { id: 98, fact: "The 'Bengali' cuisine is unique for its use of mustard oil and its emphasis on fish, as well as its famous sweets like 'Rasgulla'." },
    { id: 99, fact: "The 'Goan' cuisine is a fusion of Indian and Portuguese flavors, with ingredients like vinegar, chili, and coconut being staples." },
    { id: 100, fact: "The 'Kashmiri' cuisine (Wazwan) is heavily influenced by Persian traditions, and 'rogan josh' is one of its signature dishes." }
]


function NutriBotApp({ isAuthenticated, userId }) {
    // UPDATED: Get token info and update function from context
    const { db, updateUserTokens, hasExceededLimit } = useContext(AppContext);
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

    // ... (All useEffect hooks remain the same) ...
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

            speechRecognitionRef.current.onend = () => {
                setIsListening(false);
            };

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
            const audio = audioRef.current;
            audio.onended = () => setIsPlaying(null);
        }
    }, [isPlaying]);

    useEffect(() => {
        if (!db || !userId || !isAuthenticated) return;
        const fetchProfile = async () => {
            const docRef = doc(db, `users/${userId}/profile/info`);
            try {
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    const profileData = docSnap.data();
                    setUserProfile(profileData);
                } else {
                    setUserProfile(null);
                }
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
        if (messagesListenerUnsubscribe.current) {
            messagesListenerUnsubscribe.current();
        }

        if (db && userId && activeChatId) {
            const messagesCollectionRef = collection(db, `users/${userId}/chats/${activeChatId}/messages`);
            const q = query(messagesCollectionRef, orderBy('timestamp', 'asc'));

            messagesListenerUnsubscribe.current = onSnapshot(q, (snapshot) => {
                const fetchedMessages = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setMessages(fetchedMessages);
            }, (error) => {
                console.error("Error fetching messages for chat:", error);
            });
        }

        return () => {
            if (messagesListenerUnsubscribe.current) {
                messagesListenerUnsubscribe.current();
            }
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
            const messagesCollectionRef = collection(db, `users/${userId}/chats/${chatId}/messages`);
            const messagesSnapshot = await getDocs(messagesCollectionRef);
            const deletePromises = messagesSnapshot.docs.map(doc => deleteDoc(doc.ref));
            await Promise.all(deletePromises);

            const chatDocRef = doc(db, `users/${userId}/chats/${chatId}`);
            await deleteDoc(chatDocRef);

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
            message: 'Are you sure you want to permanently delete this chat and all its messages?',
            onConfirm: () => handleDeleteConfirm(chatId),
            confirmText: 'Delete',
            showCancelButton: true,
        });
    };

    const handleDeleteConfirm = (chatId) => {
        if (chatId) {
            deleteChatLogic(chatId);
        }
        setModalConfig({ ...modalConfig, isOpen: false });
    };

    const getBotResponse = async (chatHistory, imageData) => {
        // ... (This function's logic remains mostly the same, but we update token tracking) ...
      

      const apiChatHistory = chatHistory.map(msg => ({
            role: msg.sender === 'user' ? 'user' : 'model',
            parts: [{ text: msg.text }]
        }));

        // --- UPDATED PROMPT TO RESTRICT CONTEXT ---
        const systemPromptBase = `
        Your name is HealthAi. You are an AI-powered nutrition and health assistant for this application.
        
        Your ONLY purpose is to answer questions related to health, nutrition, food, recipes, exercise, and wellness.
        
        **Your strict rules:**
        1.  **NEVER** answer questions outside of this health and nutrition context.
        2.  If asked who created you, who you are, about programming, AI, or any other off-topic subject, you MUST politely decline.
        3.  When you decline, you must say: "I am HealthAi, your personal nutrition assistant. I can only help with questions about food, health, nutrition and wellness."
        4.  Do not use your generic "I am a large language model..." response. You are "HealthAi".
        `;

        if (userProfile && userProfile.name) {
            const profileContext = `
            The user's name is ${userProfile.name}, is ${userProfile.age} years old, has dietary restrictions of "${userProfile.restrictions}", and a health goal of "${userProfile.goal}".
            Personalize your health-related answers based on this context.
            `;
            // We combine the base rules with the user's profile
            apiChatHistory.unshift({ role: "user", parts: [{ text: systemPromptBase + profileContext }] });
        } else {
            const genericContext = `
            You are a helpful and friendly nutrition expert. 
            Generate responses with rich formatting using markdown-like syntax for bold text (**text**), lists (* list item), and horizontal rules (---) for a better UI.
            `;
            // We combine the base rules with the generic instructions
            apiChatHistory.unshift({ role: "user", parts: [{ text: systemPromptBase + genericContext }] });
        }
        // --- END OF UPDATE ---

        let payload;
        if (imageData) {
            const imagePrompt = input?.trim();
            payload = {
                contents: [{
                    role: "user",
                    parts: [
                        { text: imagePrompt },
                        {
                            inlineData: {
                                mimeType: "image/png",
                                data: imageData
                            }
                        }
                    ]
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
                if (!res.ok) {
                    const errorBody = await res.json();
                    throw new Error(`API error: ${res.status} ${res.statusText} - ${JSON.stringify(errorBody)}`);
                }
                return res.json();
            });

            if (response.candidates && response.candidates.length > 0 &&
                response.candidates[0].content && response.candidates[0].content.parts &&
                response.candidates[0].content.parts.length > 0) {

                const text = response.candidates[0].content.parts[0].text;

                // UPDATED: Use context function to update tokens and standardize logic
                if (response.usageMetadata && updateUserTokens) {
                    const promptTokens = response.usageMetadata.promptTokenCount || 0;
                    const completionTokens = response.usageMetadata.candidatesTokenCount || 0;
                    const additionalTokens = promptTokens + completionTokens;

                    if (additionalTokens > 0) {
                        updateUserTokens(additionalTokens); // Use context function
                    }
                }

                return text;
            } else {
                console.error("Unexpected API response structure:", response);
                return "I'm sorry, I couldn't get a clear response. Please try again.";
            }
        } catch (error) {
            console.error("Error fetching from Gemini API:", error);
            return "Oops! Something wrong while trying to get a response. Please check your internet connection or try again later.";
        }
    };

    const fetchNutrientFacts = async () => {
        try {
            // Simulate a network delay
            await new Promise(resolve => setTimeout(resolve, 750));
            
            const randomIndex = Math.floor(Math.random() * NUTRITION_FACTS.length);
            const randomFact = NUTRITION_FACTS[randomIndex];
            
            setFact(randomFact); // Set the fact object

        } catch (error) {
            console.error("Error fetching nutrient fact:", error);
        }
    };

    const handleTextToSpeech = async (text, index) => { /* This function remains the same */ };

    const handleSendMessage = async (message = input) => {
        if ((message.trim() === '' && !imageUpload) || !isAuthenticated || !db || !userId) return;

        // UPDATED: Check token limit before making API call
        if (hasExceededLimit) {
            setModalConfig({
                isOpen: true,
                title: 'Token Limit Exceeded',
                message: 'You have exceeded your AI token limit for this period. Please upgrade your plan to continue using the AI assistant.',
                onConfirm: () => setModalConfig({ ...modalConfig, isOpen: false }),
                confirmText: 'OK',
                showCancelButton: false,
            });
            return; // Stop the function
        }

        if (activeChatId) {
            const userMessageCount = messages.filter(msg => msg.sender === 'user').length;
            const MESSAGE_LIMIT = 10;

            if (userMessageCount >= MESSAGE_LIMIT) {
                setModalConfig({
                    isOpen: true,
                    title: 'Message Limit Reached',
                    message: 'You have reached the 10-message limit for this chat. Please start a new chat to continue.',
                    onConfirm: () => setModalConfig({ ...modalConfig, isOpen: false }),
                    confirmText: 'OK',
                    showCancelButton: false,
                });
                return;
            }
        }

        if (audioRef.current) {
            audioRef.current.pause();
            setIsPlaying(null);
        }
        
        setFact(null);

        const newUserMessage = {
            sender: 'user',
            text: message.trim(),
            image: imagePreview,
            timestamp: serverTimestamp()
        };

        const tempMessages = [...messages, { ...newUserMessage, timestamp: new Date().toISOString() }];
        setMessages(tempMessages);

        const currentImageUpload = imageUpload;
        setInput('');
        clearImageUpload();

        setIsLoading(true);
        setIsSendingImage(!!currentImageUpload);
        fetchNutrientFacts();

        // --- FIX: Declare currentChatId and initialize it with state ---
        let currentChatId = activeChatId;

        try {
            if (!currentChatId) {
                const chatsCollectionRef = collection(db, `users/${userId}/chats`);
                const newChatRef = await addDoc(chatsCollectionRef, {
                    title: message.trim().substring(0, 40),
                    createdAt: serverTimestamp()
                });
                currentChatId = newChatRef.id;
                setActiveChatId(currentChatId);
            }

            const userMessageForDb = { ...newUserMessage };
            
            const messagesCollectionRef = collection(db, `users/${userId}/chats/${currentChatId}/messages`);
            await addDoc(messagesCollectionRef, userMessageForDb);

            const botResponseText = await getBotResponse(tempMessages, currentImageUpload);

            const newBotMessage = {
                sender: 'bot',
                text: botResponseText,
                timestamp: serverTimestamp()
            };
            await addDoc(messagesCollectionRef, newBotMessage);

        } catch (error) {
            console.error("Error sending message and saving to Firestore:", error);
            const errorMessage = { sender: 'bot', text: "Sorry, I couldn't save your message. Please try again." };
            setMessages(prev => [...prev, errorMessage]);
        } finally {
            setIsLoading(false);
            setIsSendingImage(false);
        }
    };

    const toggleSpeechRecognition = () => { /* This function remains the same */ };
    
    const handleKeyPress = (e) => {
        if (e.key === 'Enter' && !isLoading) {
            handleSendMessage();
        }
    };

    const renderPage = () => {
        if (!isAuthenticated) {
            return (
                <div className="flex flex-col items-center justify-center h-full text-gray-400">
                    <div className="text-center p-4 rounded-xl bg-gray-700 border border-red-500">
                        <p className="text-base text-red-400 mb-2">Not Logged In</p>
                        <p className="text-gray-300 text-sm">Please log in or register to use the NutriBot AI assistant.</p>
                    </div>
                </div>
            );
        }

        switch (currentPage) {
            case 'home':
                return <HomePage onNavigate={setCurrentPage} />;
            case 'chat':
                return <ChatPage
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
            case 'features':
                return <FeaturesPage onGoBack={() => setCurrentPage('home')} />;
            default:
                return <HomePage onNavigate={setCurrentPage} />;
        }
    };

    return (
        <div className=" bg-gradient-to-br from-gray-900 via-purple-900 to-indigo-900 flex justify-center p-1 md:p-1 font-inter text-white">
            <div className="relative w-full max-w-6xl h-[90vh] md:h-[92vh] bg-gray-800 bg-opacity-70 backdrop-filter backdrop-blur-lg  shadow-2xl overflow-hidden border border-purple-700/50 flex flex-col md:flex-row">

                {showProfileModal && <ProfileModal onSubmit={saveUserProfile} onClose={() => setShowProfileModal(false)} userProfile={userProfile} />}

                <ConfirmationModal
                    isOpen={modalConfig.isOpen}
                    onClose={() => setModalConfig({ ...modalConfig, isOpen: false })}
                    onConfirm={modalConfig.onConfirm}
                    title={modalConfig.title}
                    message={modalConfig.message}
                    confirmText={modalConfig.confirmText}
                    showCancelButton={modalConfig.showCancelButton}
                />

                <div className="absolute inset-0  pointer-events-none border-4 border-transparent animate-pulse-slow"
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
                        onToggleHistory={() => setIsHistoryVisible(false)}
                        searchQuery={searchQuery}
                        setSearchQuery={setSearchQuery}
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
                            <button
                                onClick={() => setCurrentPage('home')}
                                className="float-left text-white p-1 md:p-2 rounded-full bg-gray-700 hover:bg-gray-600 transition-colors"
                                title="Home"
                            >
                                <Home className="w-4 h-4 md:w-5 h-5 text-gray-300" />
                            </button>
                            <button
                                onClick={() => setCurrentPage('features')}
                                className="text-white p-1 md:p-2 rounded-full bg-gray-700 hover:bg-gray-600 transition-colors"
                                title="View Features"
                            >
                                <Zap className="w-4 h-4 md:w-5 h-5 text-yellow-300" />
                            </button>
                            {isAuthenticated && (
                                <button
                                    onClick={() => setShowProfileModal(true)}
                                    className="group flex items-center text-purple-300 text-xs md:text-sm p-1 md:p-2 px-2 md:px-3 rounded-full bg-gray-700 hover:bg-gray-600 transition-colors"
                                >
                                    <ChefHat className="w-4 h-4 md:w-5 h-5 mr-1 text-purple-400 group-hover:animate-spin-slow" />
                                    {userProfile ? `Hi, ${userProfile.name}` : "Set Profile"}
                                </button>
                            )}
                            {isAuthenticated && (
                                <button
                                    onClick={() => setIsHistoryVisible(true)}
                                    className="text-white p-1 md:p-2 rounded-full bg-gray-700 hover:bg-gray-600 transition-colors"
                                    title="View Chat History"
                                >
                                    <Search className="w-4 h-4 md:w-5 h-5" />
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