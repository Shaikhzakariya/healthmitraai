import React from 'react';
import { X, AlertTriangle } from 'lucide-react';

const ConfirmationModal = ({
    isOpen,
    onClose,
    onConfirm,
    title,
    message,
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    showCancelButton = true
}) => {
    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black bg-opacity-75 backdrop-filter backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="relative w-full max-w-md p-6 m-4 bg-gray-800 border border-purple-700/50 rounded-xl shadow-2xl"
                onClick={(e) => e.stopPropagation()} // Prevent closing modal when clicking inside
            >
                {/* Close Button */}
                <button
                    onClick={onClose}
                    className="absolute top-3 right-3 p-1 rounded-full text-gray-400 hover:bg-gray-700 hover:text-white transition-colors"
                >
                    <X className="w-5 h-5" />
                </button>

                <div className="flex flex-col items-center text-center">
                    <div className="flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-purple-900 mb-4">
                        <AlertTriangle className="h-6 w-6 text-purple-400" aria-hidden="true" />
                    </div>

                    <h3 className="text-lg font-medium leading-6 text-white" id="modal-title">
                        {title}
                    </h3>
                    <div className="mt-2">
                        <p className="text-sm text-gray-300">
                            {message}
                        </p>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className={`mt-6 flex ${showCancelButton ? 'justify-between space-x-4' : 'justify-center'}`}>
                    {showCancelButton && (
                        <button
                            type="button"
                            className="flex-1 w-full inline-flex justify-center rounded-md border border-gray-600 shadow-sm px-4 py-2 bg-gray-700 text-base font-medium text-white hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-purple-500 sm:text-sm"
                            onClick={onClose}
                        >
                            {cancelText}
                        </button>
                    )}
                    <button
                        type="button"
                        className="flex-1 w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-purple-600 text-base font-medium text-white hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-purple-500 sm:text-sm"
                        onClick={onConfirm}
                    >
                        {confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ConfirmationModal;