import UIKit
import Capacitor

class ViewController: CAPBridgeViewController {
    private var scrollBehaviorObserver: NSKeyValueObservation?

    override func viewDidLoad() {
        super.viewDidLoad()
        applyBackground()
        enforceScrollBehavior()
        setupScrollObserver()
    }

    override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
        applyBackground()
        enforceScrollBehavior()
        setupScrollObserver()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        applyBackground()
        enforceScrollBehavior()
    }

    private func setupScrollObserver() {
        guard scrollBehaviorObserver == nil, let scrollView = webView?.scrollView else { return }

        scrollBehaviorObserver = scrollView.observe(
            \.contentInsetAdjustmentBehavior,
            options: [.new]
        ) { sv, _ in
            guard sv.contentInsetAdjustmentBehavior != .never else { return }
            // Reset synchronously if on main thread so no layout pass slips through
            if Thread.isMainThread {
                sv.contentInsetAdjustmentBehavior = .never
                sv.contentInset = .zero
                sv.bounces = false
                sv.alwaysBounceVertical = false
            } else {
                DispatchQueue.main.async {
                    sv.contentInsetAdjustmentBehavior = .never
                    sv.contentInset = .zero
                    sv.bounces = false
                    sv.alwaysBounceVertical = false
                }
            }
        }
    }

    private func applyBackground() {
        let bg = UIColor(red: 8.0/255.0, green: 18.0/255.0, blue: 37.0/255.0, alpha: 1.0)
        view.backgroundColor = bg
        webView?.backgroundColor = bg
        webView?.isOpaque = false
        webView?.scrollView.backgroundColor = bg
        webView?.scrollView.indicatorStyle = .white
    }

    private func enforceScrollBehavior() {
        webView?.scrollView.contentInsetAdjustmentBehavior = .never
        webView?.scrollView.contentInset = .zero
        webView?.scrollView.bounces = false
        webView?.scrollView.alwaysBounceVertical = false
    }

    override var preferredStatusBarStyle: UIStatusBarStyle {
        return .lightContent
    }

    override var prefersStatusBarHidden: Bool {
        return false
    }
}
