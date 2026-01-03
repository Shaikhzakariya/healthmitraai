import React, { useState, useContext } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import { Loader2, Send, MessageSquare, Users, Mail, Phone, Github, Twitter, Heart, MessageCircle, ExternalLink } from 'lucide-react';

const ContactFeedbackPage = ({ showCustomModal }) => {
    const { db, userId } = useContext(AppContext);
    const [activeTab, setActiveTab] = useState('feedback'); // 'feedback' or 'contact'
    
    // Feedback Form State
    const [feedbackType, setFeedbackType] = useState('general');
    const [message, setMessage] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmitFeedback = async (e) => {
        e.preventDefault();
        if (!message.trim()) {
            showCustomModal("Please enter a message before sending.");
            return;
        }
        setIsSubmitting(true);
        try {
            await addDoc(collection(db, "feedback"), {
                userId: userId || 'anonymous',
                type: feedbackType,
                message: message,
                timestamp: serverTimestamp(),
                app: 'healthmitrai' // Helps identify the app if you have multiple
            });
            showCustomModal("Thank you! Your feedback has been sent.");
            setMessage('');
            setFeedbackType('general');
        } catch (error) {
            console.error("Error sending feedback:", error);
            showCustomModal("Failed to send feedback. Please try again later.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
            <div className="text-center">
                <h1 className="text-3xl font-extrabold text-gray-800">Get in Touch</h1>
                <p className="text-gray-500 mt-1">We'd love to hear from you.</p>
            </div>

            {/* Tab Navigation */}
            <div className="flex justify-center bg-gray-100 p-1 rounded-lg">
                <button
                    onClick={() => setActiveTab('feedback')}
                    className={`w-1/2 py-2 px-4 rounded-md font-semibold transition-all ${activeTab === 'feedback' ? 'bg-white shadow text-blue-600' : 'text-gray-500'}`}
                >
                    Submit Feedback
                </button>
                <button
                    onClick={() => setActiveTab('contact')}
                    className={`w-1/2 py-2 px-4 rounded-md font-semibold transition-all ${activeTab === 'contact' ? 'bg-white shadow text-blue-600' : 'text-gray-500'}`}
                >
                    Contact Us
                </button>
            </div>

            {/* Content Area */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border">
                {activeTab === 'feedback' ? (
                    // --- Feedback Form ---
                    <div>
                        <h2 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                            <MessageSquare className="w-5 h-5 mr-2 text-blue-500" /> Send us a Message
                        </h2>
                        <form onSubmit={handleSubmitFeedback} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Feedback Type</label>
                                <select 
                                    value={feedbackType} 
                                    onChange={(e) => setFeedbackType(e.target.value)}
                                    className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="general">General Feedback</option>
                                    <option value="bug">Bug Report</option>
                                    <option value="feature">Feature Request</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Your Message</label>
                                <textarea
                                    value={message}
                                    onChange={(e) => setMessage(e.target.value)}
                                    rows="5"
                                    placeholder="Tell us what you think..."
                                    className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                    required
                                ></textarea>
                            </div>
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-lg shadow-md transition flex items-center justify-center gap-2 disabled:bg-gray-400"
                            >
                                {isSubmitting ? <Loader2 className="animate-spin w-5 h-5" /> : <Send className="w-5 h-5" />}
                                {isSubmitting ? 'Sending...' : 'Send Feedback'}
                            </button>
                        </form>
                    </div>
                ) : (
                    // --- Contact Us Info ---
                    <div className="space-y-6">
                        <h2 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                            <Users className="w-5 h-5 mr-2 text-blue-500" /> About HealthMitrai
                        </h2>
                        <p className="text-gray-600 leading-relaxed">
                            Welcome to HealthMitrai, your personal health companion. Our mission is to empower you to control your health by making it simple and intuitive to track the metrics that matter most. We believe that by understanding your data, you can make smarter, healthier choices every day.
                        </p>
                        <p className="text-gray-600 leading-relaxed">
                            This app is built with <Heart className="inline w-4 h-4 text-red-500" /> and is here to support you on your wellness journey.
                        </p>
                        
                        <div className="border-t pt-6 space-y-4">
                            <h3 className="text-lg font-semibold">Contact Channels</h3>
                            <a href="mailto:healthmitraisuport@gmail.com" className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition">
                                <div className="flex items-center gap-3">
                                    <Mail className="w-5 h-5 text-blue-500" />
                                    <div>
                                        <span className="font-semibold">Email Support</span>
                                        <span className="block text-sm text-gray-500">healthmitraisuport@gmail.com</span>
                                    </div>
                                </div>
                                <ExternalLink className="w-4 h-4 text-gray-400 flex-shrink-0" />
                            </a>
                            <a href="tel:+917021429717" className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition">
                                <div className="flex items-center gap-3">
                                    <Phone className="w-5 h-5 text-green-500" />
                                    <div>
                                        <span className="font-semibold">Phone Support</span>
                                        <span className="block text-sm text-gray-500">+91 7021429717</span>
                                    </div>
                                </div>
                                <ExternalLink className="w-4 h-4 text-gray-400 flex-shrink-0" />
                            </a>
                            <a href="https://wa.me/917021429717" target="_blank" rel="noopener noreferrer" className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition">
                                <div className="flex items-center gap-3">
                                    <MessageCircle className="w-5 h-5 text-green-500" />
                                    <div>
                                        <span className="font-semibold">WhatsApp Chat</span>
                                        <span className="block text-sm text-gray-500">+91 7021429717</span>
                                    </div>
                                </div>
                                <ExternalLink className="w-4 h-4 text-gray-400 flex-shrink-0" />
                            </a>
                        </div>
                        
                        <div className="border-t pt-6 space-y-4">
                             <h3 className="text-lg font-semibold">Follow Us</h3>
                             <div className="flex gap-4">
                                <a href="https://twitter.com/healthmitrai" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-gray-600 hover:text-blue-500">
                                    <Twitter className="w-5 h-5" /> Twitter
                                </a>
                                <a href="https://github.com/your-repo/healthmitrai" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-gray-600 hover:text-gray-800">
                                    <Github className="w-5 h-5" /> GitHub
                                </a>
                             </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ContactFeedbackPage;


